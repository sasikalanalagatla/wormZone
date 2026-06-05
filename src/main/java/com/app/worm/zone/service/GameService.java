package com.app.worm.zone.service;

import com.app.worm.zone.model.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.TextMessage;

import java.util.*;
import java.util.concurrent.*;
import java.util.stream.Collectors;

@Service
public class GameService {

    private final RoomService roomService;
    private final LeaderboardService leaderboardService;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(4);

    private static final double SEGMENT_SPACING = 15.0;
    private static final double COLLISION_RADIUS = 16.0;
    private static final double FOOD_EAT_RADIUS = 34.0;
    private static final double DEFAULT_SPEED = 6.0;
    private static final double BOOST_SPEED = 9.5;

    private final Random random = new Random();

    @Autowired
    public GameService(RoomService roomService, LeaderboardService leaderboardService) {
        this.roomService = roomService;
        this.leaderboardService = leaderboardService;
    }

    public synchronized void startGame(String roomCode) {
        Room room = roomService.getRoom(roomCode);
        if (room == null || room.getStatus() != Room.RoomStatus.LOBBY) {
            return;
        }

        room.setStatus(Room.RoomStatus.PLAYING);
        room.getWorms().clear();
        room.getFoods().clear();

        // Initialize worms for all players
        for (Player player : room.getPlayers().values()) {
            player.setAlive(true);
            player.setScore(0);
            player.setDisconnected(false);

            // Spawn worm at a random coordinate
            double startX = 200 + random.nextDouble() * (room.getMapWidth() - 400);
            double startY = 200 + random.nextDouble() * (room.getMapHeight() - 400);
            double angle = random.nextDouble() * Math.PI * 2;

            List<Worm.Position> segments = new ArrayList<>();
            // Initial worm has 10 segments stacked
            for (int i = 0; i < 10; i++) {
                segments.add(new Worm.Position(startX, startY));
            }

            Worm worm = Worm.builder()
                    .playerId(player.getId())
                    .playerName(player.getName())
                    .color(player.getColor())
                    .segments(segments)
                    .angle(angle)
                    .speed(DEFAULT_SPEED)
                    .isAlive(true)
                    .build();

            room.getWorms().put(player.getId(), worm);
        }

        // Spawn initial foods
        int numFoods = 120;
        for (int i = 0; i < numFoods; i++) {
            room.getFoods().add(spawnRandomFood(room));
        }

        // Notify clients that game has started
        WebSocketMessage startMessage = WebSocketMessage.builder()
                .type("GAME_START")
                .payload(room)
                .build();
        broadcast(room, startMessage);

        // Start the scheduled game loop task
        ScheduledFuture<?> future = scheduler.scheduleAtFixedRate(
                () -> {
                    try {
                        gameTick(room);
                    } catch (Exception e) {
                        e.printStackTrace();
                    }
                },
                0, 50, TimeUnit.MILLISECONDS // 20 Ticks per second
        );
        room.setGameLoopTask(future);
    }

    private void gameTick(Room room) {
        if (room.getStatus() != Room.RoomStatus.PLAYING) {
            return;
        }

        // Handle Reconnection Cleanup & Timeout (10 seconds disconnect grace period)
        long now = System.currentTimeMillis();
        for (Player player : room.getPlayers().values()) {
            if (player.isDisconnected() && player.getDisconnectTime() != null) {
                if (now - player.getDisconnectTime() > 10000) {
                    // Grace period expired, remove and kill worm
                    killPlayer(room, player.getId(), "Disconnected");
                    room.getPlayers().remove(player.getId());
                    
                    // Broadcast updated lobby
                    broadcastRoomUpdate(room);
                }
            }
        }

        // Check if room is empty
        if (room.getPlayers().isEmpty()) {
            roomService.removeRoom(room.getCode());
            return;
        }

        Map<String, Worm> worms = room.getWorms();
        List<Food> foods = room.getFoods();

        // 1. Move Worms and Handle Boost
        for (Worm worm : worms.values()) {
            if (!worm.isAlive()) continue;

            Player player = room.getPlayers().get(worm.getPlayerId());
            if (player == null) continue;

            // Handle speed boost energy drain
            boolean isBoosting = worm.getSpeed() == BOOST_SPEED;
            if (isBoosting) {
                if (player.getScore() > 10) {
                    // Drain score occasionally
                    if (random.nextInt(5) == 0) {
                        player.setScore(player.getScore() - 1);
                        // Drop a tiny food item as trail
                        Worm.Position tail = worm.getSegments().get(worm.getSegments().size() - 1);
                        foods.add(Food.builder()
                                .id(UUID.randomUUID().toString())
                                .x(tail.getX() + (random.nextDouble() - 0.5) * 10)
                                .y(tail.getY() + (random.nextDouble() - 0.5) * 10)
                                .value(1)
                                .color("#ffffff")
                                .build());
                    }
                } else {
                    // Turn off boost if score drops too low
                    worm.setSpeed(DEFAULT_SPEED);
                }
            }

            // Move the worm
            worm.move(room.getMapWidth(), room.getMapHeight(), SEGMENT_SPACING);

            // Handle dynamic growth based on score
            // Target length = 10 + score / 3
            int targetLength = 10 + player.getScore() / 3;
            if (worm.getSegments().size() < targetLength) {
                worm.grow(1);
            }
        }

        // 2. Check Boundary Collisions
        for (Worm worm : worms.values()) {
            if (!worm.isAlive()) continue;

            Worm.Position head = worm.getSegments().get(0);
            if (head.getX() < 10 || head.getX() > room.getMapWidth() - 10 ||
                    head.getY() < 10 || head.getY() > room.getMapHeight() - 10) {
                killPlayer(room, worm.getPlayerId(), "Hit Boundary");
            }
        }

        // 3. Check Head-to-Body Collisions (Worm hitting other worms)
        for (Worm wormA : worms.values()) {
            if (!wormA.isAlive()) continue;

            Worm.Position headA = wormA.getSegments().get(0);

            for (Worm wormB : worms.values()) {
                if (!wormB.isAlive()) continue;

                // Skip head collisions with itself
                if (wormA.getPlayerId().equals(wormB.getPlayerId())) {
                    continue;
                }

                // Check distance of headA against all segments of wormB
                for (int s = 0; s < wormB.getSegments().size(); s++) {
                    Worm.Position segB = wormB.getSegments().get(s);
                    double dx = headA.getX() - segB.getX();
                    double dy = headA.getY() - segB.getY();
                    double dist = Math.sqrt(dx * dx + dy * dy);

                    if (dist < COLLISION_RADIUS) {
                        killPlayer(room, wormA.getPlayerId(), "Collided with " + wormB.getPlayerName());
                        break;
                    }
                }
            }
        }

        // 4. Check Food Consumption
        List<Food> foodsToSpawn = new ArrayList<>();
        for (Worm worm : worms.values()) {
            if (!worm.isAlive()) continue;

            Worm.Position head = worm.getSegments().get(0);
            Player player = room.getPlayers().get(worm.getPlayerId());

            Iterator<Food> foodIterator = foods.iterator();
            while (foodIterator.hasNext()) {
                Food food = foodIterator.next();
                double dx = head.getX() - food.getX();
                double dy = head.getY() - food.getY();
                double dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < FOOD_EAT_RADIUS) {
                    // Eat food!
                    if (player != null) {
                        player.setScore(player.getScore() + food.getValue());
                    }
                    foodIterator.remove();

                    // Respawn a new food item to maintain density
                    foodsToSpawn.add(spawnRandomFood(room));
                }
            }
        }
        foods.addAll(foodsToSpawn);

        // 5. Broadcast State Update
        List<Worm> activeWorms = worms.values().stream()
                .filter(Worm::isAlive)
                .collect(Collectors.toList());

        List<WebSocketMessage.PlayerScore> lobbyLeaderboard = room.getPlayers().values().stream()
                .map(p -> WebSocketMessage.PlayerScore.builder()
                        .playerId(p.getId())
                        .name(p.getName())
                        .score(p.getScore())
                        .isAlive(p.isAlive())
                        .build())
                .sorted(Comparator.comparingInt(WebSocketMessage.PlayerScore::getScore).reversed())
                .limit(10)
                .collect(Collectors.toList());

        WebSocketMessage.GameStatePayload statePayload = WebSocketMessage.GameStatePayload.builder()
                .worms(activeWorms)
                .foods(foods)
                .leaderboard(lobbyLeaderboard)
                .build();

        WebSocketMessage updateMessage = WebSocketMessage.builder()
                .type("GAME_STATE")
                .payload(statePayload)
                .build();

        broadcast(room, updateMessage);
    }

    private void killPlayer(Room room, String playerId, String reason) {
        Worm worm = room.getWorms().get(playerId);
        Player player = room.getPlayers().get(playerId);

        if (worm != null && worm.isAlive()) {
            worm.setAlive(false);
            if (player != null) {
                player.setAlive(false);
                
                // Save score to database
                try {
                    leaderboardService.saveScore(player.getName(), player.getScore());
                } catch (Exception e) {
                    System.err.println("Failed to save score: " + e.getMessage());
                }

                // Calculate rank inside current lobby
                List<Player> sortedLobby = room.getPlayers().values().stream()
                        .sorted(Comparator.comparingInt(Player::getScore).reversed())
                        .collect(Collectors.toList());
                int rank = sortedLobby.indexOf(player) + 1;

                // Send game over payload
                WebSocketMessage.GameOverPayload gameOverPayload = WebSocketMessage.GameOverPayload.builder()
                        .score(player.getScore())
                        .rank(rank)
                        .survivalTimeSeconds(0) // Can expand to measure time delta if needed
                        .build();

                WebSocketMessage gameOverMsg = WebSocketMessage.builder()
                        .type("GAME_OVER")
                        .payload(gameOverPayload)
                        .build();
                sendToPlayer(player, gameOverMsg);
            }

            // Drop food where segments were
            List<Food> foods = room.getFoods();
            int segmentStep = 2; // Spawn food every 2nd segment to avoid too much density
            for (int i = 0; i < worm.getSegments().size(); i += segmentStep) {
                Worm.Position seg = worm.getSegments().get(i);
                foods.add(Food.builder()
                        .id(UUID.randomUUID().toString())
                        .x(seg.getX() + (random.nextDouble() - 0.5) * 10)
                        .y(seg.getY() + (random.nextDouble() - 0.5) * 10)
                        .value(3)
                        .color(worm.getColor())
                        .build());
            }
        }
    }

    private Food spawnRandomFood(Room room) {
        String color = "#ffff00"; // Default
        String[] foodColors = {"#ff0055", "#00ff77", "#0088ff", "#ffff00", "#ff00ff", "#00ffff", "#ff8800"};
        color = foodColors[random.nextInt(foodColors.length)];
        
        return Food.builder()
                .id(UUID.randomUUID().toString())
                .x(20 + random.nextDouble() * (room.getMapWidth() - 40))
                .y(20 + random.nextDouble() * (room.getMapHeight() - 40))
                .value(2)
                .color(color)
                .build();
    }

    public void updateWormAngle(String roomCode, String playerId, double angle, boolean boost) {
        Room room = roomService.getRoom(roomCode);
        if (room != null && room.getStatus() == Room.RoomStatus.PLAYING) {
            Worm worm = room.getWorms().get(playerId);
            if (worm != null && worm.isAlive() && Double.isFinite(angle)) {
                worm.setAngle(angle);
                worm.setSpeed(boost ? BOOST_SPEED : DEFAULT_SPEED);
            }
        }
    }

    public void handlePlayerJoinLobby(Room room, Player player) {
        broadcastRoomUpdate(room);
    }

    public void handlePlayerLeave(String roomCode, String playerId) {
        Room room = roomService.getRoom(roomCode);
        if (room == null) return;

        Player player = room.getPlayers().get(playerId);
        if (player == null) return;

        if (room.getStatus() == Room.RoomStatus.LOBBY) {
            room.getPlayers().remove(playerId);
            if (playerId.equals(room.getHostId())) {
                if (!room.getPlayers().isEmpty()) {
                    String nextHostId = room.getPlayers().keySet().iterator().next();
                    room.setHostId(nextHostId);
                    room.getPlayers().get(nextHostId).setHost(true);
                } else {
                    roomService.removeRoom(roomCode);
                    return;
                }
            }
            broadcastRoomUpdate(room);
        } else if (room.getStatus() == Room.RoomStatus.PLAYING) {
            // Set disconnected state, wait for reconnect
            player.setDisconnected(true);
            player.setDisconnectTime(System.currentTimeMillis());
            broadcastRoomUpdate(room);
        }
    }

    public void broadcastRoomUpdate(Room room) {
        WebSocketMessage updateMessage = WebSocketMessage.builder()
                .type("ROOM_UPDATE")
                .payload(room)
                .build();
        broadcast(room, updateMessage);
    }

    public void broadcast(Room room, WebSocketMessage message) {
        String json;
        try {
            json = objectMapper.writeValueAsString(message);
        } catch (Exception e) {
            return;
        }
        TextMessage textMessage = new TextMessage(json);
        for (Player p : room.getPlayers().values()) {
            if (p.getSession() != null && p.getSession().isOpen() && !p.isDisconnected()) {
                try {
                    p.getSession().sendMessage(textMessage);
                } catch (Exception e) {
                    // Ignore, connection is closed
                }
            }
        }
    }

    public void sendToPlayer(Player player, WebSocketMessage message) {
        if (player.getSession() == null || !player.getSession().isOpen()) {
            return;
        }
        try {
            String json = objectMapper.writeValueAsString(message);
            player.getSession().sendMessage(new TextMessage(json));
        } catch (Exception e) {
            // Ignore
        }
    }
}
