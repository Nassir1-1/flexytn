package com.university.course;

import jakarta.xml.ws.Endpoint;

public class MovieExtraPublish {
    public static void main(String[] args) {
        MovieExtraServiceImp service = new MovieExtraServiceImp();
        String port = Envloader.get("PORT_EXTRA");
        if (port == null) port = "6002"; // different port from movie CRUD service

        String url = "http://localhost:" + port + "/movieExtra";
        Endpoint.publish(url, service);
        System.out.println("SOAP Movie Extra Service running at " + url + "?wsdl");
    }
}
