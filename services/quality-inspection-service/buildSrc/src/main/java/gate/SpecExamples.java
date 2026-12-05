package gate;

import org.yaml.snakeyaml.Yaml;

import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * 從規格目錄數出「應該執行的範例」（D-126）。
 *
 * <p>驗收測試自己也讀 examples.yaml 來列出測試；這裡刻意另外讀一次，不共用它的程式：
 * 驗收測試少列了範例時，兩邊的數目才會不同。</p>
 */
public final class SpecExamples {

    private SpecExamples() {}

    /**
     * @return 「目錄/範例名稱」→ 矩陣的列數；不是矩陣的範例是 0。
     */
    public static Map<String, Integer> expected(Path specsDir) throws IOException {
        Map<String, Integer> out = new TreeMap<>();
        if (!Files.isDirectory(specsDir)) {
            return out;
        }
        List<Path> directories;
        try (Stream<Path> children = Files.list(specsDir)) {
            directories = children.filter(Files::isDirectory).sorted().collect(Collectors.toList());
        }
        for (Path directory : directories) {
            Path file = directory.resolve("examples.yaml");
            if (!Files.isRegularFile(file)) {
                continue;
            }
            Object doc;
            try (Reader reader = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
                doc = new Yaml().load(reader);
            }
            Object examples = doc instanceof Map ? ((Map<?, ?>) doc).get("examples") : null;
            if (!(examples instanceof List)) {
                continue;
            }
            for (Object item : (List<?>) examples) {
                Object name = item instanceof Map ? ((Map<?, ?>) item).get("name") : null;
                if (!(name instanceof String)) {
                    throw new IllegalArgumentException(file + "：範例沒有 name：" + item);
                }
                Object matrix = ((Map<?, ?>) item).get("matrix");
                Object rows = matrix instanceof Map ? ((Map<?, ?>) matrix).get("rows") : null;
                out.put(directory.getFileName() + "/" + name, rows instanceof List ? ((List<?>) rows).size() : 0);
            }
        }
        return out;
    }
}
