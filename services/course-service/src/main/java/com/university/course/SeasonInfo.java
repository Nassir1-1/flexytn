package com.university.course;

import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlType;

@XmlAccessorType(XmlAccessType.FIELD)
@XmlType(name = "SeasonInfo", propOrder = {"seasonId", "seasonNumber", "releaseYear"})
public class SeasonInfo {
    private int seasonId;
    private int seasonNumber;
    private int releaseYear;

    public SeasonInfo() { }

    public SeasonInfo(int seasonId, int seasonNumber, int releaseYear) {
        this.seasonId = seasonId;
        this.seasonNumber = seasonNumber;
        this.releaseYear = releaseYear;
    }

    public int getSeasonId() { return seasonId; }
    public int getSeasonNumber() { return seasonNumber; }
    public int getReleaseYear() { return releaseYear; }
}
