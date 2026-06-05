package com.app.worm.zone.service;

import com.app.worm.zone.model.Score;
import com.app.worm.zone.repository.ScoreRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class LeaderboardService {

    private final ScoreRepository scoreRepository;

    @Autowired
    public LeaderboardService(ScoreRepository scoreRepository) {
        this.scoreRepository = scoreRepository;
    }

    public List<Score> getTopScores() {
        return scoreRepository.findTop10ByOrderByScoreDesc();
    }

    public Score saveScore(String playerName, int scoreValue) {
        if (playerName == null || playerName.trim().isEmpty()) {
            playerName = "Guest Worm";
        }
        Score score = Score.builder()
                .playerName(playerName)
                .score(scoreValue)
                .achievedAt(LocalDateTime.now())
                .build();
        return scoreRepository.save(score);
    }
}
