package com.university.course;

import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlType;

@XmlAccessorType(XmlAccessType.FIELD)
@XmlType(name = "SeriesInfo", propOrder = {"seriesId", "title", "description", "genre", "releaseYear"})
public class SeriesInfo {
    private int seriesId;
    private String title;
    private String description;
    private String genre;
    private int releaseYear;

    public SeriesInfo() { }

    public SeriesInfo(int seriesId, String title, String description, String genre, int releaseYear) {
        this.seriesId = seriesId;
        this.title = title;
        this.description = description;
        this.genre = genre;
        this.releaseYear = releaseYear;
    }

    public int getSeriesId() { return seriesId; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getGenre() { return genre; }
    public int getReleaseYear() { return releaseYear; }
}
