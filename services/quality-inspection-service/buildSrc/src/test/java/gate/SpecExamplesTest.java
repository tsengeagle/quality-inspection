package gate;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** 從規格目錄數出「應該執行的範例」（D-126）。與驗收測試的執行器是兩份各自獨立的讀法。 */
class SpecExamplesTest {

    @TempDir
    Path specs;

    private void write(String directory, String... lines) throws IOException {
        Path dir = Files.createDirectories(specs.resolve(directory));
        Files.write(dir.resolve("examples.yaml"), String.join("\n", lines).getBytes(StandardCharsets.UTF_8));
    }

    @Test
    void everyExampleOfEveryDirectoryIsExpected() throws IOException {
        write("thing", "spec_version: 2", "examples:", "  - name: plain", "    when: {}", "  - name: other");
        write("part", "spec_version: 1", "examples:", "  - name: only");
        Files.createDirectories(specs.resolve("no-examples"));
        Files.write(specs.resolve("README.md"), new byte[0]);
        assertEquals(Map.of("thing/plain", 0, "thing/other", 0, "part/only", 0), SpecExamples.expected(specs));
    }

    @Test
    void matrixExampleExpectsOneRunPerRow() throws IOException {
        write("thing", "spec_version: 2", "examples:", "  - name: grid",
                "    matrix: { columns: [a], key: [a], rows: [[x], [y], [z]] }");
        assertEquals(Map.of("thing/grid", 3), SpecExamples.expected(specs));
    }

    @Test
    void fileWithoutExamplesExpectsNothing() throws IOException {
        write("thing", "spec_version: 2", "fixtures: {}");
        assertEquals(Map.of(), SpecExamples.expected(specs));
    }

    @Test
    void exampleWithoutANameIsAnError() throws IOException {
        write("thing", "spec_version: 2", "examples:", "  - when: {}");
        assertThrows(IllegalArgumentException.class, () -> SpecExamples.expected(specs));
    }

    @Test
    void missingSpecsDirectoryExpectsNothing() throws IOException {
        assertEquals(Map.of(), SpecExamples.expected(specs.resolve("nope")));
    }
}
