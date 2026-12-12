package com.tzuchi.his.quality.inspection.infrastructure.persistence;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.persistence.Column;
import javax.persistence.EntityManager;
import javax.persistence.Table;
import javax.persistence.metamodel.EntityType;
import java.lang.reflect.Field;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 漏網 E-14（D-147）：BigDecimal 欄位沒有標 precision、scale 時，Hibernate 用預設的 (19,2)，
 * 第一版資料表照它產生，權重因此只存得下兩位小數。validate 對數值型別放寬（D-045），兩邊不一致也不會報。
 * 這支測試要求每個 BigDecimal 欄位都明寫位數，而且與 migration 建出來的資料表欄位相同。
 * 它不知道規格要求幾位；規格與資料表的一致由經過資料表讀回的範例守（D-147 第 9 點）。
 */
@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:decimal-columns;MODE=Oracle;DB_CLOSE_DELAY=-1",
        "spring.jpa.database-platform=com.tzuchi.his.quality.inspection.infrastructure.persistence.H2OracleCompatibleDialect",
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class DecimalColumnDeclarationTest {

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void everyDecimalColumnDeclaresThePrecisionAndScaleOfItsTableColumn() {
        List<String> problems = new ArrayList<>();
        int checked = 0;
        for (EntityType<?> entity : entityManager.getMetamodel().getEntities()) {
            Class<?> type = entity.getJavaType();
            Table table = type.getAnnotation(Table.class);
            String tableName = table != null && !table.name().isEmpty() ? table.name() : type.getSimpleName();
            for (Field field : type.getDeclaredFields()) {
                if (field.getType() != BigDecimal.class) {
                    continue;
                }
                checked++;
                String where = type.getSimpleName() + "." + field.getName();
                Column column = field.getAnnotation(Column.class);
                if (column == null || column.precision() == 0) {
                    problems.add(where + "：沒有標 precision、scale（Hibernate 會用預設的 19、2）");
                    continue;
                }
                String columnName = column.name().isEmpty() ? field.getName() : column.name();
                List<Map<String, Object>> rows = jdbc.queryForList(
                        "select numeric_precision, numeric_scale from information_schema.columns"
                                + " where upper(table_name) = ? and upper(column_name) = ?",
                        tableName.toUpperCase(), columnName.toUpperCase());
                if (rows.size() != 1) {
                    problems.add(where + "：資料表 " + tableName + " 找不到欄位 " + columnName);
                    continue;
                }
                int precision = ((Number) rows.get(0).get("NUMERIC_PRECISION")).intValue();
                int scale = ((Number) rows.get(0).get("NUMERIC_SCALE")).intValue();
                if (precision != column.precision() || scale != column.scale()) {
                    problems.add(where + "：entity 標 (" + column.precision() + "," + column.scale()
                            + ")，資料表是 (" + precision + "," + scale + ")");
                }
            }
        }
        // 找不到任何欄位代表這支測試沒有在檢查東西
        assertThat(checked).as("檢查到的 BigDecimal 欄位數").isGreaterThanOrEqualTo(8);
        assertThat(problems).isEmpty();
    }
}
