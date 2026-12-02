package com.university.course;

import jakarta.jws.WebService;
import jakarta.annotation.Resource;
import jakarta.xml.ws.WebServiceContext;
import jakarta.xml.ws.handler.MessageContext;
import jakarta.xml.ws.handler.soap.SOAPMessageContext;
import jakarta.xml.soap.SOAPException;
import jakarta.xml.soap.SOAPHeader;
import jakarta.xml.soap.SOAPMessage;
import org.jdbi.v3.core.Jdbi;
import io.jsonwebtoken.Claims;

import java.util.List;

@WebService(
    serviceName = "MovieExtraService",
    portName = "MovieExtraServicePort",
    targetNamespace = "http://course.university.com/",
    endpointInterface = "com.university.course.MovieExtraService"
)
public class MovieExtraServiceImp implements MovieExtraService {

    private final Jdbi jdbi;

    public MovieExtraServiceImp() {
        jdbi = SupabaseConnection.getJdbi();
        if (jdbi == null) throw new RuntimeException("DB connection failed");
    }

    // ---------------- JWT & Role Helpers ----------------
    @Resource
    private WebServiceContext wsContext;

    private String extractTokenFromHeader() {
        try {
            MessageContext mc = wsContext.getMessageContext();
            if (mc instanceof SOAPMessageContext) {
                SOAPMessageContext smc = (SOAPMessageContext) mc;
                SOAPMessage msg = smc.getMessage();
                if (msg == null) return null;
                SOAPHeader header = msg.getSOAPHeader();
                if (header == null) return null;
                java.util.Iterator<?> it = header.getChildElements();
                while (it.hasNext()) {
                    Object node = it.next();
                    if (node instanceof jakarta.xml.soap.SOAPElement) {
                        jakarta.xml.soap.SOAPElement el = (jakarta.xml.soap.SOAPElement) node;
                        String localName = el.getLocalName();
                        if ("auth".equalsIgnoreCase(localName) || "Authorization".equalsIgnoreCase(localName)) {
                            String txt = el.getTextContent();
                            if (txt != null && !txt.trim().isEmpty()) {
                                return txt.trim();
                            }
                        }
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("Failed to extract token from SOAP header: " + e.getMessage());
        }
        return null;
    }

    private Claims validateToken(String token) {
        String usedToken = token;
        if (usedToken == null || usedToken.trim().isEmpty()) {
            usedToken = extractTokenFromHeader();
            if (usedToken == null || usedToken.trim().isEmpty()) {
                System.err.println("ERROR: Token is null or empty (body and header)!");
                throw new RuntimeException("Token is required but was not provided");
            } else {
                System.out.println("Token found in SOAP Header (length: " + usedToken.length() + ")");
            }
        }
        System.out.println("Validating token: " + usedToken.substring(0, Math.min(20, usedToken.length())) + "...");
        return JWTUtil.validateToken(usedToken);
    }

    private void checkAdmin(String token) {
        Claims claims = validateToken(token);
        String role = claims.get("role", String.class);
        System.out.println("User role: " + role);
        if (!"ADMIN".equalsIgnoreCase(role))
            throw new RuntimeException("Unauthorized: Admin only");
    }

    // ---------------- Admin Methods ----------------
    @Override
    public String addSeries(String title, String description, String genre, int releaseYear, String token) {
        System.out.println("=== addSeries called ===");
        System.out.println("Title: " + title);
        System.out.println("Description: " + description);
        System.out.println("Genre: " + genre);
        System.out.println("ReleaseYear: " + releaseYear);
        System.out.println("Token: " + (token == null ? "NULL" : token.substring(0, Math.min(20, token.length())) + "..."));
        System.out.println("=====================");
        
        checkAdmin(token);
        
        jdbi.useHandle(handle ->
            handle.createUpdate("INSERT INTO series (title, description, genre, release_year) VALUES (:t, :d, :g, :y)")
                  .bind("t", title)
                  .bind("d", description)
                  .bind("g", genre)
                  .bind("y", releaseYear)
                  .execute()
        );
        return "Series added: " + title;
    }

    @Override
    public String addSeason(int seriesId, int seasonNumber, int releaseYear, String token) {
        System.out.println("=== addSeason called ===");
        System.out.println("SeriesId: " + seriesId);
        System.out.println("SeasonNumber: " + seasonNumber);
        System.out.println("ReleaseYear: " + releaseYear);
        System.out.println("Token: " + (token == null ? "NULL" : token.substring(0, Math.min(20, token.length())) + "..."));
        System.out.println("=====================");
        
        checkAdmin(token);
        
        jdbi.useHandle(handle ->
            handle.createUpdate("INSERT INTO season (series_id, season_number, release_year) VALUES (:sid, :sn, :ry)")
                  .bind("sid", seriesId)
                  .bind("sn", seasonNumber)
                  .bind("ry", releaseYear)
                  .execute()
        );
        return "Season " + seasonNumber + " added to series ID " + seriesId;
    }

    @Override
    public String addEpisode(int seasonId, int episodeNumber, String title, int durationMinutes, String videoUrl, String token) {
        checkAdmin(token);
        
        jdbi.useHandle(handle ->
            handle.createUpdate("INSERT INTO episode (season_id, episode_number, title, duration_minutes, video_url) " +
                                "VALUES (:sid, :en, :t, :dm, :vu)")
                  .bind("sid", seasonId)
                  .bind("en", episodeNumber)
                  .bind("t", title)
                  .bind("dm", durationMinutes)
                  .bind("vu", videoUrl)
                  .execute()
        );
        return "Episode " + episodeNumber + " added to season ID " + seasonId;
    }

    // ---------------- User Methods ----------------
    @Override
    public List<String> getSeriesByTitle(String title, String token) {
        validateToken(token);
        
        return jdbi.withHandle(handle ->
            handle.createQuery("SELECT title FROM series WHERE title ILIKE :t")
                  .bind("t", "%" + title + "%")
                  .mapTo(String.class)
                  .list()
        );
    }

    @Override
    public List<String> getSeasonsBySeries(int seriesId, String token) {
        validateToken(token);
        
        return jdbi.withHandle(handle ->
            handle.createQuery("SELECT season_number || ' (' || release_year || ')' FROM season WHERE series_id = :id ORDER BY season_number")
                  .bind("id", seriesId)
                  .mapTo(String.class)
                  .list()
        );
    }

    @Override
    public List<String> getEpisodesBySeason(int seasonId, String token) {
        validateToken(token);
        
        return jdbi.withHandle(handle ->
            handle.createQuery("SELECT episode_number || '. ' || title FROM episode WHERE season_id = :id ORDER BY episode_number")
                  .bind("id", seasonId)
                  .mapTo(String.class)
                  .list()
        );
    }
}   