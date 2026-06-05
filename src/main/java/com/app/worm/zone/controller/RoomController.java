package com.app.worm.zone.controller;

import com.app.worm.zone.model.Player;
import com.app.worm.zone.model.Room;
import com.app.worm.zone.service.RoomService;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/rooms")
@CrossOrigin
public class RoomController {

    private final RoomService roomService;

    @Autowired
    public RoomController(RoomService roomService) {
        this.roomService = roomService;
    }

    @PostMapping("/create")
    public ResponseEntity<?> createRoom(@RequestBody CreateRoomRequest request) {
        if (request.getHostName() == null || request.getHostName().trim().isEmpty()) {
            return ResponseEntity.badRequest().body("Host name is required");
        }
        Room room = roomService.createRoom(request.getHostName());
        Player host = room.getPlayers().values().iterator().next();
        
        return ResponseEntity.ok(new RoomActionResponse(
                room.getCode(),
                host.getId(),
                host.getName(),
                host.getColor()
        ));
    }

    @PostMapping("/join")
    public ResponseEntity<?> joinRoom(@RequestBody JoinRoomRequest request) {
        if (request.getRoomCode() == null || request.getRoomCode().trim().isEmpty()) {
            return ResponseEntity.badRequest().body("Room code is required");
        }
        if (request.getPlayerName() == null || request.getPlayerName().trim().isEmpty()) {
            return ResponseEntity.badRequest().body("Player name is required");
        }
        
        try {
            Player player = roomService.joinRoom(request.getRoomCode(), request.getPlayerName());
            return ResponseEntity.ok(new RoomActionResponse(
                    request.getRoomCode().toUpperCase(),
                    player.getId(),
                    player.getName(),
                    player.getColor()
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/{code}")
    public ResponseEntity<?> getRoom(@PathVariable String code) {
        Room room = roomService.getRoom(code);
        if (room == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(room);
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CreateRoomRequest {
        private String hostName;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class JoinRoomRequest {
        private String roomCode;
        private String playerName;
    }

    @Data
    @AllArgsConstructor
    public static class RoomActionResponse {
        private String roomCode;
        private String playerId;
        private String playerName;
        private String color;
    }
}
