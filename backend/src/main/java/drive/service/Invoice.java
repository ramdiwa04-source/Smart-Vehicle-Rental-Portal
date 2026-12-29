package drive.service;

import java.io.*;
import java.util.*;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.*;

public class Invoice {

  public static byte[] render(Map<String, Object> row) throws IOException {
    try (var doc = new PDDocument(); var out = new ByteArrayOutputStream()) {
      var page = new PDPage();
      doc.addPage(page);
      try (var c = new PDPageContentStream(doc, page)) {
        c.beginText();
        c.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 14);
        c.newLineAtOffset(48, 730);
        c.showText(
          "VELORA   /   " +
            ("Paid".equals(row.get("payment"))
              ? "Payment receipt"
              : "Booking invoice") +
            "   #" +
            row.get("id")
        );
        for (String field : List.of(
          "name",
          "location",
          "pickup",
          "dropoff",
          "status",
          "amount",
          "method",
          "payment",
          "transaction_id",
          "paid_at",
          "refund",
          "reference_id"
        )) {
          if (row.get(field) == null) continue;
          c.newLineAtOffset(0, -32);
          c.showText(
            field.replace('_', ' ') +
              ": " +
              (field.equals("amount") ? "INR " : "") +
              row.get(field).toString().replaceAll("[^ -~]", "?")
          );
        }
        c.endText();
      }
      doc.save(out);
      return out.toByteArray();
    }
  }
}
