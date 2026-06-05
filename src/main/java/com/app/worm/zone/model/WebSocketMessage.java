package com.app.worm.zone.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WebSocketMessage {
    private String type;
    private Object payload;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MovePayload {
        private double angle;
        private boolean boost;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GameStatePayload {
        private List<Worm> worms;
        private List<Food> foods;
        private List<PlayerScore> leaderboard;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PlayerScore {
        private String playerId;
        private String name;
        private int score;
        private boolean isAlive;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GameOverPayload {
        private int score;
        private int rank;
        private long survivalTimeSeconds;
    }
}
