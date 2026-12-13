package com.edgemart.tools;

import com.edgemart.commerce.Inputs;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mongodb.ConnectionString;
import com.mongodb.MongoClientSettings;
import com.mongodb.client.MongoClients;
import com.mongodb.client.model.UpdateOneModel;
import com.mongodb.client.model.UpdateOptions;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Properties;
import java.util.TreeMap;
import java.util.concurrent.TimeUnit;
import org.bson.Document;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.core.io.FileSystemResource;

/** Adds browse-only starter products to the seller named by a private backend configuration. */
public final class StarterCatalogue {
  public static void main(String[] args) {
    try {
      run(args);
    } catch (IllegalStateException e) {
      System.err.println(e.getMessage());
      System.exit(1);
    } catch (Exception e) {
      System.err.println("Starter catalogue setup failed (" + e.getClass().getSimpleName()
          + "). Check the manifest, Atlas connectivity, and database permissions.");
      System.exit(1);
    }
  }

  private static void run(String[] args) throws Exception {
    if (org.slf4j.LoggerFactory.getLogger("org.mongodb.driver") instanceof ch.qos.logback.classic.Logger logger)
      logger.setLevel(ch.qos.logback.classic.Level.OFF);
    if (args.length != 2 || !List.of("--check", "--apply", "--refresh-photos").contains(args[0]))
      throw new IllegalStateException("Usage: StarterCatalogue --check|--apply|--refresh-photos <private-backend-config.yml>");
    var yaml = new YamlPropertiesFactoryBean();
    yaml.setResources(new FileSystemResource(args[1]));
    Properties config = yaml.getObject();
    String uri = require(config, "spring.data.mongodb.uri");
    String email = require(config, "edgemart.import-owner-email").toLowerCase(Locale.ROOT);
    var connection = new ConnectionString(uri);
    if (!connection.isSrvProtocol() || connection.getDatabase() == null)
      throw new IllegalStateException("The configuration must name an Atlas database and seller.");

    var mapper = new ObjectMapper();
    Listing[] listings = mapper.readValue(Path.of("starter-catalogue.json").toFile(), Listing[].class);
    var departments = new TreeMap<String, Integer>();
    var slugs = new HashSet<String>();
    var photos = new HashSet<String>();
    for (Listing listing : listings) {
      if (!Inputs.DEPARTMENTS.contains(listing.department())
          || !listing.slug().matches("[a-z0-9-]{3,64}") || !slugs.add(listing.slug())
          || listing.price() <= 0 || listing.price() > 10_000_000
          || !listing.photo().matches("[a-z0-9-]+\\.(jpg|png)") || !photos.add(listing.photo())
          || (listing.previousPhoto() != null && !listing.previousPhoto().matches("[a-z0-9-]+\\.(jpg|png)"))
          || !Files.isRegularFile(Path.of("../frontend/public/images/starter", listing.photo())))
        throw new IllegalStateException("The starter catalogue has an invalid listing or missing image.");
      departments.merge(listing.department(), 1, Integer::sum);
    }
    if (!departments.keySet().equals(Inputs.DEPARTMENTS)
        || departments.values().stream().anyMatch(count -> count < 10))
      throw new IllegalStateException("The starter catalogue must cover all ten departments.");

    var settings = MongoClientSettings.builder().applyConnectionString(connection)
        .applyToClusterSettings(cluster -> cluster.serverSelectionTimeout(12, TimeUnit.SECONDS))
        .applyToSocketSettings(socket -> socket.connectTimeout(12, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)).build();
    try (var client = MongoClients.create(settings)) {
      var database = client.getDatabase(connection.getDatabase());
      var matches = database.getCollection("accounts").find(new Document("email", email))
          .projection(new Document("_id", 1)).limit(2).into(new ArrayList<>());
      if (matches.size() != 1)
        throw new IllegalStateException("Could not match exactly one owner account in Atlas.");
      String owner = matches.get(0).get("_id").toString();
      String sellerId = "seller-" + owner;
      var seller = database.getCollection("seller_profiles")
          .find(new Document("_id", sellerId).append("accountId", owner)).first();
      if (seller == null)
        throw new IllegalStateException("The configured Atlas owner has no matching seller store.");

      System.out.println("Seller store: " + seller.getString("store"));
      System.out.println("Starter listings by department: " + departments);
      if (args[0].equals("--check")) return;

      var products = database.getCollection("products");
      if (args[0].equals("--refresh-photos")) {
        List<UpdateOneModel<Document>> changes = new ArrayList<>();
        for (Listing listing : listings) {
          if (listing.previousPhoto == null) continue;
          var filter = new Document("_id", "seller-product-starter-" + owner + "-" + listing.slug)
              .append("sellerId", sellerId).append("sampleListing", true)
              .append("imageUrl", "/images/starter/" + listing.previousPhoto);
          var update = new Document("$set", new Document("imageUrl", "/images/starter/" + listing.photo)
              .append("updatedAt", Instant.now().toString())).append("$inc", new Document("version", 1L));
          changes.add(new UpdateOneModel<>(filter, update));
        }
        long refreshed = changes.isEmpty() ? 0 : products.bulkWrite(changes).getModifiedCount();
        System.out.printf("Updated %d of %d sample photo references.%n", refreshed, changes.size());
        return;
      }
      List<UpdateOneModel<Document>> inserts = new ArrayList<>();
      String now = Instant.now().toString();
      for (Listing listing : listings) {
        String id = "seller-product-starter-" + owner + "-" + listing.slug();
        inserts.add(new UpdateOneModel<>(new Document("_id", id),
            new Document("$setOnInsert", listing.product(sellerId, now)), new UpdateOptions().upsert(true)));
      }
      int inserted = products.bulkWrite(inserts).getUpserts().size();
      long stored = products.countDocuments(new Document("_id",
          new Document("$in", inserts.stream().map(row -> ((Document) row.getFilter()).getString("_id")).toList()))
          .append("sellerId", sellerId).append("sampleListing", true));
      System.out.printf("Atlas confirmed %d starter listings. Inserted %d new listings.%n", stored, inserted);
      if (stored != listings.length)
        throw new IllegalStateException("Some starter IDs already belong to other records. Existing records were preserved.");
    }
  }

  private static String require(Properties config, String name) {
    String value = config.getProperty(name, "").trim();
    if (value.isEmpty()) throw new IllegalStateException("Missing private configuration value " + name + ".");
    return value;
  }

  private record Listing(String department, String slug, String name, long price,
      String variant, String subCategory, String description, String photo, String previousPhoto, Document details) {
    Document product(String sellerId, String timestamp) {
      return new Document("name", name).append("category", department).append("department", department)
          .append("sellerId", sellerId).append("description", description)
          .append("imageUrl", "/images/starter/" + photo).append("price", BigDecimal.valueOf(price).setScale(2).toPlainString())
          .append("variant", variant).append("stock", 0).append("status", "active")
          .append("details", details == null ? new Document() : details).append("subCategory", subCategory)
          .append("sku", "SAMPLE-" + slug.toUpperCase(Locale.ROOT))
          .append("sampleListing", true).append("rxRequired", false)
          .append("createdAt", timestamp).append("updatedAt", timestamp).append("version", 0L);
    }
  }
}
