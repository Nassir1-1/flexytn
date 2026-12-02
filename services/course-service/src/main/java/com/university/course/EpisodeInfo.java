package com.university.course;

import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlType;

@XmlAccessorType(XmlAccessType.FIELD)
@XmlType(name = "EpisodeInfo", propOrder = {"episodeId", "episodeNumber", "title", "durationMinutes", "videoUrl"})
public class EpisodeInfo {
    private int episodeId;
    private int episodeNumber;
    private String title;
    private int durationMinutes;
    private String videoUrl;

    public EpisodeInfo() { }

    public EpisodeInfo(int episodeId, int episodeNumber, String title, int durationMinutes, String videoUrl) {
        this.episodeId = episodeId;
        this.episodeNumber = episodeNumber;
        this.title = title;
        this.durationMinutes = durationMinutes;
        this.videoUrl = videoUrl;
    }

    public int getEpisodeId() { return episodeId; }
    public int getEpisodeNumber() { return episodeNumber; }
    public String getTitle() { return title; }
    public int getDurationMinutes() { return durationMinutes; }
    public String getVideoUrl() { return videoUrl; }
}
