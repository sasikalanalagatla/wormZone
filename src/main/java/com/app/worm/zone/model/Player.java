package com.app.worm.zone.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import org.springframework.web.socket.WebSocketSession;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Player {
    private String id;
    private String name;
    private String color;
    private boolean isHost;
    private boolean isAlive;
    private int score;
    
    @JsonIgnore
    private transient WebSocketSession session;
    
    private boolean isDisconnected;
    private Long disconnectTime; // Unix timestamp for reconnection grace period
}
