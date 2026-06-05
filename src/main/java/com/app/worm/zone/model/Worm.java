package com.app.worm.zone.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Worm {
    private String playerId;
    private String playerName;
    private String color;
    private List<Position> segments;
    private double angle; // in radians
    private double speed;
    private boolean isAlive;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Position {
        private double x;
        private double y;
    }

    public void move(double mapWidth, double mapHeight, double segmentSpacing) {
        if (!isAlive || segments.isEmpty()) {
            return;
        }

        // Move head
        Position head = segments.get(0);
        double nextX = head.getX() + Math.cos(angle) * speed;
        double nextY = head.getY() + Math.sin(angle) * speed;
        
        head.setX(nextX);
        head.setY(nextY);

        // Make body segments follow
        for (int i = 1; i < segments.size(); i++) {
            Position prev = segments.get(i - 1);
            Position curr = segments.get(i);

            double dx = prev.getX() - curr.getX();
            double dy = prev.getY() - curr.getY();
            double dist = Math.sqrt(dx * dx + dy * dy);

            if (dist > segmentSpacing) {
                double ratio = segmentSpacing / dist;
                curr.setX(prev.getX() - dx * ratio);
                curr.setY(prev.getY() - dy * ratio);
            }
        }
    }

    public void grow(int numSegments) {
        if (segments.isEmpty()) return;
        Position tail = segments.get(segments.size() - 1);
        for (int i = 0; i < numSegments; i++) {
            segments.add(new Position(tail.getX(), tail.getY()));
        }
    }
}
