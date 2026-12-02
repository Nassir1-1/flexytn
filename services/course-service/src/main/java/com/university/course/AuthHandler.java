package com.university.course;

import jakarta.xml.soap.SOAPMessage;
import jakarta.xml.soap.SOAPHeader;
import jakarta.xml.soap.SOAPElement;
import jakarta.xml.ws.handler.soap.SOAPHandler;
import jakarta.xml.ws.handler.soap.SOAPMessageContext;
import jakarta.xml.ws.handler.MessageContext;
import javax.xml.namespace.QName;



import java.util.Iterator;
import java.util.Set;

public class AuthHandler implements SOAPHandler<SOAPMessageContext> {

    @Override
    public boolean handleMessage(SOAPMessageContext context) {
        Boolean isOutbound = (Boolean) context.get(MessageContext.MESSAGE_OUTBOUND_PROPERTY);

        if (!isOutbound) { // inbound request
            try {
                SOAPMessage message = context.getMessage();
                SOAPHeader header = message.getSOAPHeader();

                if (header == null) {
                    throw new RuntimeException("Missing SOAP header");
                }

                // Look for <auth> element in header
                Iterator<?> it = header.getChildElements(new QName("auth"));
                if (!it.hasNext()) {
                    throw new RuntimeException("Missing auth header");
                }

                SOAPElement authElement = (SOAPElement) it.next();
                String token = authElement.getValue();

                // Use your JWT utility class
                try {
                    JWTUtil.validateToken(token); // throws exception if invalid
                } catch (Exception e) {
                    throw new RuntimeException("Invalid JWT token");
                }

            } catch (Exception e) {
                throw new RuntimeException("Unauthorized: " + e.getMessage());
            }
        }

        return true;
    }

    @Override
    public boolean handleFault(SOAPMessageContext context) {
        return true;
    }

    @Override
    public void close(MessageContext context) { }

    @Override
    public Set<QName> getHeaders() {
        return null;
    }
}
