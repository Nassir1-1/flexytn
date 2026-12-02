package com.university.course;

import jakarta.jws.WebService;
import jakarta.jws.WebMethod;
import jakarta.jws.WebParam;
import java.util.List;

@WebService(name = "MovieExtraService", targetNamespace = "http://course.university.com/")
public interface MovieExtraService {

    @WebMethod
    String addSeries(
        @WebParam(name = "title") String title, 
        @WebParam(name = "description") String description, 
        @WebParam(name = "genre") String genre, 
        @WebParam(name = "releaseYear") int releaseYear, 
        @WebParam(name = "token") String token
    );
    
    @WebMethod
    String addSeason(
        @WebParam(name = "seriesId") int seriesId, 
        @WebParam(name = "seasonNumber") int seasonNumber, 
        @WebParam(name = "releaseYear") int releaseYear, 
        @WebParam(name = "token") String token
    );
    
    @WebMethod
    String addEpisode(
        @WebParam(name = "seasonId") int seasonId, 
        @WebParam(name = "episodeNumber") int episodeNumber, 
        @WebParam(name = "title") String title, 
        @WebParam(name = "durationMinutes") int durationMinutes, 
        @WebParam(name = "videoUrl") String videoUrl, 
        @WebParam(name = "token") String token
    );
    
    @WebMethod
    List<SeriesInfo> getSeriesByTitle(
        @WebParam(name = "title") String title, 
        @WebParam(name = "token") String token
    );
    
    @WebMethod
    List<SeasonInfo> getSeasonsBySeries(
        @WebParam(name = "seriesId") int seriesId, 
        @WebParam(name = "token") String token
    );
    
    @WebMethod
    List<EpisodeInfo> getEpisodesBySeason(
        @WebParam(name = "seasonId") int seasonId, 
        @WebParam(name = "token") String token
    );
}