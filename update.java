//JAVA 25

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

// Single-file JBang release prep script for Numbers.
// Updates local asset URLs in public/index.html with a UTC timestamp and regenerates upload_map.json for deploy_ftp.
class Update {
    private static final Path PUBLIC_DIR = Path.of("public");
    private static final Path INDEX_PATH = PUBLIC_DIR.resolve("index.html");
    private static final Path UPLOAD_MAP_PATH = Path.of("upload_map.json");
    private static final String REMOTE_ROOT = "/public_html_raul/apps/numbers";

    private static final DateTimeFormatter RELEASE_FORMAT = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private static final Pattern ASSET_ATTR_PATTERN = Pattern.compile(
        "(?<prefix>\\b(?:href|src)=[\"'])(?<url>[^\"']+)(?<suffix>[\"'])"
    );
    private static final Pattern LOCAL_ASSET_PATTERN = Pattern.compile(
        "^(?:(?:css/|js/).+\\.(?:css|js)|favicon\\.ico)$"
    );

    public record UploadEntry(String local, String remote) {}

    public static void main(String... args) {
        try {
            if (args.length > 0) {
                throw new IllegalArgumentException("Usage: jbang update.java");
            }

            var version = ZonedDateTime.now(ZoneOffset.UTC).format(RELEASE_FORMAT);
            updateAssetUrls(INDEX_PATH, version);
            generateUploadMap(PUBLIC_DIR, UPLOAD_MAP_PATH, REMOTE_ROOT);
        } catch (Exception exception) {
            System.err.println("Error: " + exception.getMessage());
            System.exit(1);
        }
    }

    private static void updateAssetUrls(Path indexPath, String version) throws IOException {
        if (!Files.isRegularFile(indexPath)) {
            throw new IOException(indexPath + " does not exist.");
        }

        var html = Files.readString(indexPath, StandardCharsets.UTF_8);
        var matcher = ASSET_ATTR_PATTERN.matcher(html);
        var updated = new StringBuilder();
        int updatedAssets = 0;

        while (matcher.find()) {
            var url = matcher.group("url");
            var updatedUrl = updateAssetUrl(url, version);

            if (updatedUrl != null) {
                updatedAssets++;
                var replacement = matcher.group("prefix") + updatedUrl + matcher.group("suffix");
                matcher.appendReplacement(updated, Matcher.quoteReplacement(replacement));
            } else {
                matcher.appendReplacement(updated, Matcher.quoteReplacement(matcher.group(0)));
            }
        }
        matcher.appendTail(updated);

        if (updatedAssets == 0) {
            throw new IllegalStateException(
                "No local CSS, JavaScript, or favicon URLs found in " + indexPath + "."
            );
        }

        Files.writeString(indexPath, updated.toString(), StandardCharsets.UTF_8);
        System.out.println("Updated " + updatedAssets + " asset URLs in " + indexPath + " with release " + version + ".");
    }

    private static String updateAssetUrl(String url, String version) {
        int hashIndex = url.indexOf('#');
        String pathAndQuery = hashIndex >= 0 ? url.substring(0, hashIndex) : url;
        String fragment = hashIndex >= 0 ? url.substring(hashIndex + 1) : null;

        int queryIndex = pathAndQuery.indexOf('?');
        String path = queryIndex >= 0 ? pathAndQuery.substring(0, queryIndex) : pathAndQuery;
        String query = queryIndex >= 0 ? pathAndQuery.substring(queryIndex + 1) : "";

        if (!LOCAL_ASSET_PATTERN.matcher(path).matches()) {
            return null;
        }

        List<String> queryParts = new ArrayList<>();
        if (!query.isEmpty()) {
            for (String part : query.split("&")) {
                if (!part.isEmpty() && !part.startsWith("v=")) {
                    queryParts.add(part);
                }
            }
        }
        queryParts.add("v=" + version);

        String updatedUrl = path + "?" + String.join("&", queryParts);
        if (fragment != null) {
            updatedUrl = updatedUrl + "#" + fragment;
        }
        return updatedUrl;
    }

    private static void generateUploadMap(Path sourceDirectory, Path uploadMapFile, String remoteRoot)
        throws IOException {
        if (!Files.isDirectory(sourceDirectory)) {
            throw new IOException(sourceDirectory + " directory does not exist.");
        }

        var entries = new ArrayList<UploadEntry>();
        try (Stream<Path> paths = Files.walk(sourceDirectory)) {
            List<Path> files = paths
                .filter(Files::isRegularFile)
                .sorted(Comparator.comparing(path -> sourceDirectory.relativize(path).toString().replace('\\', '/')))
                .toList();

            for (var file : files) {
                var relativePath = sourceDirectory.relativize(file).toString().replace('\\', '/');
                var localPath = sourceDirectory.toString().replace('\\', '/') + "/" + relativePath;
                var remotePath = remoteRoot + "/" + relativePath;
                entries.add(new UploadEntry(localPath, remotePath));
            }
        }

        var existed = Files.exists(uploadMapFile);
        Files.writeString(uploadMapFile, formatUploadMapJson(entries), StandardCharsets.UTF_8);
        var action = existed ? "Updated" : "Created";
        System.out.println(action + " " + uploadMapFile + " (" + entries.size() + " files).");
    }

    private static String formatUploadMapJson(List<UploadEntry> entries) {
        var json = new StringBuilder("[\n");
        for (int i = 0; i < entries.size(); i++) {
            var entry = entries.get(i);
            json.append("    {\n")
                .append("        \"local\": \"").append(escapeJson(entry.local())).append("\",\n")
                .append("        \"remote\": \"").append(escapeJson(entry.remote())).append("\"\n")
                .append("    }");
            if (i + 1 < entries.size()) {
                json.append(",");
            }
            json.append("\n");
        }
        json.append("]\n");
        return json.toString();
    }

    private static String escapeJson(String value) {
        return value
            .replace("\\", "\\\\")
            .replace("\"", "\\\"");
    }
}
