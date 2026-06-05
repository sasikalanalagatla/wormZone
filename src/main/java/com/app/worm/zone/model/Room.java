package com.app.worm.zone.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ScheduledFuture;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Room {
    private String code;
    private String hostId;
    
    @Builder.Default
    private Map<String, Player> players = new ConcurrentHashMap<>();
    
    @Builder.Default
    private Map<String, Worm> worms = new ConcurrentHashMap<>();
    
    @Builder.Default
    private List<Food> foods = new ArrayList<>();
    
    @Builder.Default
    private RoomStatus status = RoomStatus.LOBBY;
    
    @Builder.Default
    private double mapWidth = 2400;
    
    @Builder.Default
    private double mapHeight = 2400;
    
    @Builder.Default
    private int maxPlayers = 10;

    @JsonIgnore
    private transient ScheduledFuture<?> gameLoopTask;

    public enum RoomStatus {
        LOBBY, PLAYING, ENDED
    }
}
