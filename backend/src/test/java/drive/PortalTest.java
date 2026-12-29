package drive;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import drive.dto.Forms.Rent;
import drive.repository.Bookings;
import drive.service.Rentals;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = "spring.datasource.url=${TEST_DB_URL}")
@AutoConfigureMockMvc
class PortalTest {

  @Autowired
  MockMvc mvc;

  @Autowired
  JdbcTemplate db;

  @Autowired
  Rentals rentals;

  @Autowired
  Bookings bookings;

  @Autowired
  ObjectMapper json;

  MockHttpSession session = new MockHttpSession();

  org.springframework.test.web.servlet.ResultActions request(
    String method,
    String path,
    String data
  ) throws Exception {
    var response = mvc
      .perform(get("/api/auth/csrf").session(session))
      .andExpect(status().isOk())
      .andReturn()
      .getResponse();
    var result = mvc.perform(
      org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request(
        org.springframework.http.HttpMethod.valueOf(method),
        "/api/" + path
      )
        .session(session)
        .header(
          "X-CSRF-TOKEN",
          json.readTree(response.getContentAsString()).get("token").asText()
        )
        .contentType("application/json")
        .content(data)
    );
    session = (MockHttpSession) result.andReturn().getRequest().getSession();
    return result;
  }

  @Test
  void lifecycle() throws Exception {
    String email = UUID.randomUUID() + "@example.org";
    String form = json.writeValueAsString(
      Map.of("name", "Tester", "email", email, "password", UUID.randomUUID())
    );
    mvc
      .perform(
        post("/api/auth/register").contentType("application/json").content(form)
      )
      .andExpect(status().isForbidden());
    request("POST", "auth/register", form).andExpect(status().isOk());
    request("POST", "auth/login", form).andExpect(status().isOk());
    request("GET", "admin/users", "").andExpect(status().isForbidden());
    long uid = db.queryForObject(
      "select id from users where email=?",
      Long.class,
      email
    );
    var start = LocalDateTime.now().plusDays(3).withNano(0);
    var rent = new Rent(
      1,
      start,
      start.plusHours(2),
      "Bengaluru Central",
      "CASH"
    );
    request(
      "POST",
      "bookings",
      json.writeValueAsString(
        new Rent(1, start, start, "Bengaluru Central", "CASH")
      )
    ).andExpect(status().isBadRequest());
    var body = request("POST", "bookings", json.writeValueAsString(rent))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.amount").value(240))
      .andReturn()
      .getResponse();
    long id = json.readTree(body.getContentAsString()).get("id").asLong();
    assertEquals(uid, bookings.findById(id).orElseThrow().userId);
    request("GET", "payments/my", "").andExpect(
      jsonPath("$[0].payment").value("Due")
    );
    request("GET", "bookings/" + id + "/invoice", "").andExpect(
      content().contentType("application/pdf")
    );
    request("PUT", "bookings/" + id + "/cancel", "").andExpect(status().isOk());
    try (var pool = Executors.newFixedThreadPool(2)) {
      var barrier = new CyclicBarrier(2);
      Callable<Long> reserve = () -> {
        barrier.await();
        try {
          return rentals.reserve(uid, rent).id;
        } catch (IllegalArgumentException e) {
          assertTrue(e.getMessage().contains("Already booked"));
          return 0L;
        }
      };
      var results = pool.invokeAll(List.of(reserve, reserve));
      long a = results.getFirst().get(),
        b = results.getLast().get();
      assertTrue((a == 0) ^ (b == 0));
      id = a + b;
    }
    db.update("update users set role_id=2 where id=?", uid);
    session = new MockHttpSession();
    request("POST", "auth/login", form).andExpect(status().isOk());
    request("GET", "admin/dashboard", "")
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.totals.bookings").isNumber());
    request("PUT", "admin/payments/" + id + "/cash", "").andExpect(
      status().isOk()
    );
    for (String state : List.of("Confirmed", "Active", "Completed"))
      request(
        "PUT",
        "admin/bookings/" + id,
        "{\"message\":\"" + state + "\"}"
      ).andExpect(status().isOk());
    request("GET", "vehicles?sort=rating", "").andExpect(
      jsonPath("$[0].brand").exists()
    );
    request("GET", "vehicles/1", "").andExpect(
      jsonPath("$.calendar").isArray()
    );
    String vehicle = """
    {"name":"Test","brand":"Sample","model":"SUV","category_id":"4","registration":"TEST-100","fuel":"Electric","seats":"5","transmission":"Auto","location":"Station","description":"Test fleet","hourly":"99","daily":"900","available":true,"images":["https://example.org/car.png"]}
    """;
    var saved = request("POST", "admin/vehicles", vehicle)
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.images[0]").exists())
      .andReturn();
    String path =
      "admin/vehicles/" +
      json
        .readTree(saved.getResponse().getContentAsString())
        .get("id")
        .asLong();
    request("PUT", path, vehicle.replace("Electric", "Hybrid")).andExpect(
      jsonPath("$.fuel").value("Hybrid")
    );
    request("DELETE", path, "").andExpect(status().isOk());
    request("POST", "auth/logout", "").andExpect(status().isNoContent());
    request("GET", "admin/bookings", "").andExpect(status().isUnauthorized());
  }
}
