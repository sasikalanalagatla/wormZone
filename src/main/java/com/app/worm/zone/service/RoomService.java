package com.app.worm.zone.service;

import com.app.worm.zone.model.Player;
import com.app.worm.zone.model.Room;
import com.app.worm.zone.model.Worm;
import org.springframework.stereotype.Service;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class RoomService {

    private final Map<String, Room> rooms = new ConcurrentHashMap<>();
    private static final String CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    private static final int CODE_LENGTH = 6;
    private final Random random = new Random();

    private final String[] presetColors = {
        "#ff5e62", "#ff9966", "#4facfe", "#00f2fe", "#43e97b", "#38f9d7", "#a18cd1", "#fbc2eb",
        "#f857a6", "#ff5858", "#11998e", "#38ef7d", "#130cb7", "#52e5e7", "#ff0844", "#ffb199"
    };

    public Room getRoom(String code) {
        if (code == null) return null;
        return rooms.get(code.toUpperCase());
    }

    public Map<String, Room> getAllRooms() {
        return rooms;
    }

    public Room createRoom(String hostName) {
        String code = generateUniqueCode();
        String hostId = UUID.randomUUID().toString();
        
        String color = getRandomColor();
        Player host = Player.builder()
                .id(hostId)
                .name(hostName)
                .color(color)
                .isHost(true)
                .isAlive(true)
                .score(0)
                .isDisconnected(false)
                .build();

        Room room = Room.builder()
                .code(code)
                .hostId(hostId)
                .players(new ConcurrentHashMap<>())
                .worms(new ConcurrentHashMap<>())
                .foods(new ArrayList<>())
                .status(Room.RoomStatus.LOBBY)
                .build();
                
        room.getPlayers().put(hostId, host);
        rooms.put(code, room);
        return room;
    }

    public Player joinRoom(String code, String playerName) {
        Room room = getRoom(code);
        if (room == null) {
            throw new IllegalArgumentException("Room not found with code: " + code);
        }
        if (room.getStatus() != Room.RoomStatus.LOBBY) {
            throw new IllegalArgumentException("Room is already in progress or ended.");
        }
        if (room.getPlayers().size() >= room.getMaxPlayers()) {
            throw new IllegalArgumentException("Room is full.");
        }

        String playerId = UUID.randomUUID().toString();
        String color = getRandomColor();
        Player player = Player.builder()
                .id(playerId)
                .name(playerName)
                .color(color)
                .isHost(false)
                .isAlive(true)
                .score(0)
                .isDisconnected(false)
                .build();

        room.getPlayers().put(playerId, player);
        return player;
    }

    public void removeRoom(String code) {
        Room room = getRoom(code);
        if (room != null) {
            if (room.getGameLoopTask() != null) {
                room.getGameLoopTask().cancel(true);
            }
            rooms.remove(code);
        }
    }

    private String generateUniqueCode() {
        String code;
        do {
            StringBuilder sb = new StringBuilder(CODE_LENGTH);
            for (int i = 0; i < CODE_LENGTH; i++) {
                sb.append(CHARACTERS.charAt(random.nextInt(CHARACTERS.length())));
            }
            code = sb.toString();
        } while (rooms.containsKey(code));
        return code;
    }

    private String getRandomColor() {
        return presetColors[random.nextInt(presetColors.length)];
    }
}
