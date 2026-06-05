package com.app.worm.zone.websocket;

import com.app.worm.zone.model.Player;
import com.app.worm.zone.model.Room;
import com.app.worm.zone.model.WebSocketMessage;
import com.app.worm.zone.service.GameService;
import com.app.worm.zone.service.RoomService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import java.io.IOException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

@Component
public class GameWebSocketHandler extends TextWebSocketHandler {

    private final RoomService roomService;
    private final GameService gameService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    public GameWebSocketHandler(RoomService roomService, GameService gameService) {
        this.roomService = roomService;
        this.gameService = gameService;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        Map<String, String> params = parseQueryString(session.getUri().getQuery());
        String roomCode = params.get("roomCode");
        String playerId = params.get("playerId");

        if (roomCode == null || playerId == null) {
            session.close(new CloseStatus(4000, "Missing roomCode or playerId"));
            return;
        }

        Room room = roomService.getRoom(roomCode);
        if (room == null) {
            session.close(new CloseStatus(4001, "Room not found"));
            return;
        }

        Player player = room.getPlayers().get(playerId);
        if (player == null) {
            session.close(new CloseStatus(4002, "Player not registered in this room"));
            return;
        }

        // Cache parameters in session attributes for easy access on close
        session.getAttributes().put("roomCode", roomCode.toUpperCase());
        session.getAttributes().put("playerId", playerId);

        // Associate session with player
        player.setSession(session);
        player.setDisconnected(false);
        player.setDisconnectTime(null);

        // Notify other clients
        gameService.handlePlayerJoinLobby(room, player);
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        String payloadString = message.getPayload();
        WebSocketMessage wsMessage;
        try {
            wsMessage = objectMapper.readValue(payloadString, WebSocketMessage.class);
        } catch (Exception e) {
            return; // Ignore malformed message
        }

        String roomCode = (String) session.getAttributes().get("roomCode");
        String playerId = (String) session.getAttributes().get("playerId");

        if (roomCode == null || playerId == null) {
            return;
        }

        Room room = roomService.getRoom(roomCode);
        if (room == null) return;

        if ("START".equals(wsMessage.getType())) {
            // Verify host
            if (playerId.equals(room.getHostId())) {
                gameService.startGame(roomCode);
            }
        } else if ("MOVE".equals(wsMessage.getType())) {
            // Parse movement payload
            try {
                WebSocketMessage.MovePayload movePayload = objectMapper.convertValue(
                        wsMessage.getPayload(),
                        WebSocketMessage.MovePayload.class
                );
                gameService.updateWormAngle(roomCode, playerId, movePayload.getAngle(), movePayload.isBoost());
            } catch (Exception e) {
                // Ignore conversion errors
            }
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
        String roomCode = (String) session.getAttributes().get("roomCode");
        String playerId = (String) session.getAttributes().get("playerId");

        if (roomCode != null && playerId != null) {
            gameService.handlePlayerLeave(roomCode, playerId);
        }
    }

    private Map<String, String> parseQueryString(String query) {
        Map<String, String> map = new HashMap<>();
        if (query == null) return map;
        String[] pairs = query.split("&");
        for (String pair : pairs) {
            String[] idx = pair.split("=", 2);
            if (idx.length == 2) {
                String key = URLDecoder.decode(idx[0], StandardCharsets.UTF_8);
                String value = URLDecoder.decode(idx[1], StandardCharsets.UTF_8);
                map.put(key, value);
            }
        }
        return map;
    }
}
