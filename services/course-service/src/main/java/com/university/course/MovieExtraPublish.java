package com.university.course;

import com.sun.net.httpserver.Filter;
import com.sun.net.httpserver.HttpContext;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import jakarta.xml.ws.Endpoint;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.Executors;

/**
 * Publishes the SOAP service on 0.0.0.0:PORT_EXTRA (default 6002) at /movieExtra.
 * WSDL: http://localhost:6002/movieExtra?wsdl
 * A small filter adds CORS headers so the React app (browser) can call the service.
 */
public class MovieExtraPublish {

    public static void main(String[] args) throws Exception {
        JWTUtil.init();                                   // fail fast if JWT_SECRET is missing/too short
        MovieExtraServiceImp service = new MovieExtraServiceImp();   // fail fast if the DB config is missing

        int port = Integer.parseInt(Envloader.get("PORT_EXTRA", "6002"));
        String host = Envloader.get("BIND_HOST", "0.0.0.0");
        List<String> origins = Arrays.asList(
                Envloader.get("CORS_ORIGINS", "http://localhost:3001").split("\\s*,\\s*"));

        HttpServer server = HttpServer.create(new InetSocketAddress(host, port), 0);
        server.setExecutor(Executors.newFixedThreadPool(8));

        HttpContext context = server.createContext("/movieExtra");
        context.getFilters().add(new CorsFilter(origins));

        Endpoint endpoint = Endpoint.create(service);
        endpoint.publish(context);
        server.start();

        System.out.println("SOAP Movie Extra Service listening on " + host + ":" + port
                + "  ->  /movieExtra?wsdl");
    }

    /** CORS filter (answers the browser preflight OPTIONS request). */
    static class CorsFilter extends Filter {
        private final List<String> allowedOrigins;

        CorsFilter(List<String> allowedOrigins) {
            this.allowedOrigins = allowedOrigins;
        }

        @Override
        public void doFilter(HttpExchange exchange, Chain chain) throws IOException {
            String origin = exchange.getRequestHeaders().getFirst("Origin");
            if (origin != null && allowedOrigins.contains(origin)) {
                exchange.getResponseHeaders().set("Access-Control-Allow-Origin", origin);
                exchange.getResponseHeaders().set("Vary", "Origin");
                exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
                exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type, SOAPAction, Authorization");
                exchange.getResponseHeaders().set("Access-Control-Max-Age", "600");
            }
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                exchange.close();
                return;
            }
            chain.doFilter(exchange);
        }

        @Override
        public String description() {
            return "CORS filter";
        }
    }
}
