package com.university.course;

import io.jsonwebtoken.Claims;
import jakarta.annotation.Resource;
import jakarta.jws.WebService;
import jakarta.xml.soap.SOAPElement;
import jakarta.xml.soap.SOAPHeader;
import jakarta.xml.soap.SOAPMessage;
import jakarta.xml.ws.WebServiceContext;
import jakarta.xml.ws.handler.MessageContext;
import jakarta.xml.ws.handler.soap.SOAPMessageContext;
import org.jdbi.v3.core.Jdbi;

import java.util.Iterator;
import java.util.List;

@WebService(
    serviceName = "MovieExtraService",
    portName = "MovieExtraServicePort",
    targetNamespace = "http://course.university.com/",
    endpointInterface = "com.university.course.MovieExtraService"
)
public class MovieExtraServiceImp implements MovieExtraService {

    private final Jdbi jdbi;

    @Resource
    private WebServiceContext wsContext;

    public MovieExtraServiceImp() {
        jdbi = SupabaseConnection.getJdbi();
    }

    // ---------------- JWT & role helpers ----------------

    /** Optional fallback: token sent in a SOAP header named "auth" or "Authorization". */
    private String extractTokenFromHeader() {
        try {
            MessageContext mc = wsContext.getMessageContext();
            if (mc instanceof SOAPMessageContext) {
                SOAPMessage msg = ((SOAPMessageContext) mc).getMessage();
                if (msg == null) return null;
                SOAPHeader header = msg.getSOAPHeader();
                if (header == null) return null;
                Iterator<?> it = header.getChildElements();
                while (it.hasNext()) {
                    Object node = it.next();
                    if (node instanceof SOAPElement) {
                        SOAPElement el = (SOAPElement) node;
                        String name = el.getLocalName();
                        if ("auth".equalsIgnoreCase(name) || "Authorization".equalsIgnoreCase(name)) {
                            String txt = el.getTextContent();
                            if (txt != null && !txt.trim().isEmpty()) return txt.trim();
                        }
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("Could not read SOAP header: " + e.getClass().getSimpleName());
        }
        return null;
    }

    private Claims validateToken(String token) {
        String used = token;
        if (used == null || used.trim().isEmpty()) {
            used = extractTokenFromHeader();
        }
        return JWTUtil.validateToken(used);   // never logs the token
    }

    private void checkAdmin(String token) {
        String role = validateToken(token).get("role", String.class);
        if (!"ADMIN".equalsIgnoreCase(role)) {
            throw new SecurityException("Forbidden: admin only");
        }
    }

    private static void requireText(String value, String field) {
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalArgumentException(field + " is required");
        }
    }

    // ---------------- Admin operations ----------------

    @Override
    public String addSeries(String title, String description, String genre, int releaseYear, String token) {
        checkAdmin(token);
        requireText(title, "title");
        jdbi.useHandle(handle ->
            handle.createUpdate("INSERT INTO series (title, description, genre, release_year) VALUES (:t, :d, :g, :y)")
                  .bind("t", title.trim())
                  .bind("d", description)
                  .bind("g", genre)
                  .bind("y", releaseYear)
                  .execute()
        );
        return "Series added: " + title.trim();
    }

    @Override
    public String addSeason(int seriesId, int seasonNumber, int releaseYear, String token) {
        checkAdmin(token);
        try {
            jdbi.useHandle(handle ->
                handle.createUpdate("INSERT INTO season (series_id, season_number, release_year) VALUES (:sid, :sn, :ry)")
                      .bind("sid", seriesId)
                      .bind("sn", seasonNumber)
                      .bind("ry", releaseYear)
                      .execute()
            );
        } catch (org.jdbi.v3.core.JdbiException e) {
            System.err.println("addSeason failed: " + e.getClass().getSimpleName());
            throw new IllegalArgumentException("Could not add season (does series " + seriesId + " exist?)");
        }
        return "Season " + seasonNumber + " added to series ID " + seriesId;
    }

    @Override
    public String addEpisode(int seasonId, int episodeNumber, String title, int durationMinutes, String videoUrl, String token) {
        checkAdmin(token);
        requireText(title, "title");
        try {
            jdbi.useHandle(handle ->
                handle.createUpdate("INSERT INTO episode (season_id, episode_number, title, duration_minutes, video_url) "
                                  + "VALUES (:sid, :en, :t, :dm, :vu)")
                      .bind("sid", seasonId)
                      .bind("en", episodeNumber)
                      .bind("t", title.trim())
                      .bind("dm", durationMinutes)
                      .bind("vu", videoUrl)
                      .execute()
            );
        } catch (org.jdbi.v3.core.JdbiException e) {
            System.err.println("addEpisode failed: " + e.getClass().getSimpleName());
            throw new IllegalArgumentException("Could not add episode (does season " + seasonId + " exist?)");
        }
        return "Episode " + episodeNumber + " added to season ID " + seasonId;
    }

    // ---------------- Read operations (any authenticated user) ----------------

    @Override
    public List<SeriesInfo> getSeriesByTitle(String title, String token) {
        validateToken(token);
        String search = title == null ? "" : title.trim();
        return jdbi.withHandle(handle ->
            handle.createQuery("SELECT id, title, description, genre, release_year FROM series "
                             + "WHERE title ILIKE :like ORDER BY (lower(title) = lower(:exact)) DESC, title")
                  .bind("like", "%" + search + "%")
                  .bind("exact", search)
                  .map((rs, ctx) -> new SeriesInfo(
                          rs.getInt("id"),
                          rs.getString("title"),
                          rs.getString("description"),
                          rs.getString("genre"),
                          rs.getInt("release_year")))
                  .list()
        );
    }

    @Override
    public List<SeasonInfo> getSeasonsBySeries(int seriesId, String token) {
        validateToken(token);
        return jdbi.withHandle(handle ->
            handle.createQuery("SELECT id, season_number, release_year FROM season WHERE series_id = :id ORDER BY season_number")
                  .bind("id", seriesId)
                  .map((rs, ctx) -> new SeasonInfo(
                          rs.getInt("id"),
                          rs.getInt("season_number"),
                          rs.getInt("release_year")))
                  .list()
        );
    }

    @Override
    public List<EpisodeInfo> getEpisodesBySeason(int seasonId, String token) {
        validateToken(token);
        return jdbi.withHandle(handle ->
            handle.createQuery("SELECT id, episode_number, title, duration_minutes, video_url FROM episode "
                             + "WHERE season_id = :id ORDER BY episode_number")
                  .bind("id", seasonId)
                  .map((rs, ctx) -> new EpisodeInfo(
                          rs.getInt("id"),
                          rs.getInt("episode_number"),
                          rs.getString("title"),
                          rs.getInt("duration_minutes"),
                          rs.getString("video_url")))
                  .list()
        );
    }
}
