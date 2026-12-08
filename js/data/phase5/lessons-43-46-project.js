(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 43 ───────────────────────── */
    43: {
      time: '90 phút', level: 'Trung cấp',
      goals: [
        'Dùng JdbcClient để chạy SQL trực tiếp, tham số hoá và ánh xạ kết quả sang record',
        'Hiểu triết lý Spring Data JDBC (aggregate, đơn giản, không lazy loading) và khi nào chọn nó',
        'Chọn đúng công cụ giữa JPA, Spring Data JDBC và JdbcClient cho từng loại tác vụ',
        'Kết hợp JPA (ghi) với JdbcClient (báo cáo) trong cùng transaction và tránh các bẫy',
      ],
      blocks: [
        h('1. Khi JPA không phải công cụ tốt nhất'),
        p('JPA rất tiện cho CRUD trên mô hình đối tượng. Nhưng với <strong>báo cáo, thống kê, truy vấn nhiều JOIN/window function</strong> (bài 26), JPQL gò bó và bạn vẫn phải "dịch" ngược sang SQL để hiểu nó làm gì. Khi đó cách đơn giản nhất là viết <strong>chính SQL</strong>, với tham số hoá an toàn và ánh xạ kết quả gọn. Đó là việc của <code>JdbcClient</code>.'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-jdbc</artifactId>            <!-- chỉ cần nếu KHÔNG dùng starter data-jpa; starter JPA đã kéo JDBC -->
</dependency>
`, { lang: 'xml' }),

        h('2. JdbcClient'),
        p('<code>JdbcClient</code> (Spring Framework 6.1+) là API <em>fluent</em> hiện đại, thay thế phần lớn nhu cầu viết <code>JdbcTemplate</code>/<code>NamedParameterJdbcTemplate</code>. Boot tự cấu hình sẵn một bean <code>JdbcClient</code> để tiêm vào.'),
        code(J`
public record TopItem(UUID id, String title, long loanCount) { }

@Repository
class ReportRepository {
    private final JdbcClient jdbc;

    ReportRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    List<TopItem> topItems(int limit) {
        return jdbc.sql("""
                SELECT i.id, i.title, COUNT(*) AS loan_count
                FROM loans l
                JOIN items i ON i.id = l.item_id
                GROUP BY i.id, i.title
                ORDER BY loan_count DESC
                LIMIT :limit
                """)
            .param("limit", limit)                  // tham số có tên: an toàn trước SQL injection (bài 26)
            .query(TopItem.class)                   // ánh xạ theo tên cột: loan_count → loanCount
            .list();
    }
}
`, { title: 'ReportRepository.java' }),
        table(['Method', 'Ý nghĩa'], [
          ['<code>.sql("…")</code>', 'Bắt đầu với câu SQL (text block rất hợp, bài 5)'],
          ['<code>.param("name", value)</code> / <code>.params(Map)</code>', 'Tham số có tên (<code>:name</code>) hoặc theo vị trí (<code>?</code>)'],
          ['<code>.query(Record.class)</code> / <code>.query(rowMapper)</code>', 'Chọn cách ánh xạ mỗi dòng kết quả'],
          ['<code>.list()</code>, <code>.set()</code>, <code>.stream()</code>', 'Trả về danh sách, tập hợp, hoặc stream (phải đóng)'],
          ['<code>.single()</code>, <code>.optional()</code>', 'Đúng một kết quả / có thể không có (<code>Optional</code>)'],
          ['<code>.update()</code>', 'INSERT/UPDATE/DELETE, trả số dòng bị ảnh hưởng'],
        ]),
        code(J`
// Một giá trị
long overdue = jdbc.sql("SELECT COUNT(*) FROM loans WHERE returned_on IS NULL AND due_on < :today")
        .param("today", LocalDate.now(clock))
        .query(Long.class).single();

// Có thể không có
Optional<Member> m = jdbc.sql("SELECT id, name, email FROM members WHERE email = :email")
        .param("email", email)
        .query(MemberRow.class).optional();

// Ghi
int rows = jdbc.sql("UPDATE items SET loan_days = :days WHERE id = :id")
        .param("days", 21).param("id", itemId)
        .update();

// Lấy khoá sinh tự động
var keys = new GeneratedKeyHolder();
jdbc.sql("INSERT INTO authors (name) VALUES (:name)").param("name", "Robert Martin").update(keys, "id");
long newId = keys.getKey().longValue();
`),
        warn('Với INSERT/UPDATE/DELETE hàng loạt (hàng nghìn dòng), dùng <code>JdbcTemplate.batchUpdate</code> hoặc <code>NamedParameterJdbcTemplate.batchUpdate</code> để gửi theo lô; <code>JdbcClient</code> dành cho từng câu lệnh. Luôn <strong>tham số hoá</strong>, không nối chuỗi vào SQL.'),
        tip('<code>query(Record.class)</code> ánh xạ cột theo <em>tên</em>, hiểu quy ước <code>snake_case</code> → <code>camelCase</code>. Nếu tên cột không khớp tên component của record, đặt alias trong SQL (<code>COUNT(*) AS loan_count</code>) thay vì viết <code>RowMapper</code> thủ công.'),
        code(J`
// Báo cáo nâng cao với window function (bài 26): số lượt mượn theo tháng và tổng luỹ kế
public record MonthlyLoans(LocalDate month, long loans, long cumulative) { }

List<MonthlyLoans> monthly() {
    return jdbc.sql("""
            WITH per_month AS (
                SELECT date_trunc('month', borrowed_on)::date AS month, COUNT(*) AS loans
                FROM loans GROUP BY 1
            )
            SELECT month, loans, SUM(loans) OVER (ORDER BY month) AS cumulative
            FROM per_month
            ORDER BY month
            """)
        .query(MonthlyLoans.class).list();
}
`),

        h('3. Spring Data JDBC'),
        p('<strong>Spring Data JDBC</strong> cho bạn repository tương tự Spring Data JPA nhưng với mô hình <em>đơn giản có chủ đích</em>: không persistence context, không dirty checking, không lazy loading, không cache cấp 1. Mỗi thao tác là một câu SQL có thể đoán trước.'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-data-jdbc</artifactId>
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-data-jdbc-test</artifactId>
  <scope>test</scope>
</dependency>
`, { lang: 'xml' }),
        code(J`
@Table("authors")
public record Author(@Id Long id, String name) { }                  // entity có thể là record bất biến

public interface AuthorRepository extends ListCrudRepository<Author, Long> {
    List<Author> findByNameContainingIgnoreCase(String part);

    @Query("SELECT * FROM authors WHERE name ILIKE :q ORDER BY name")
    List<Author> search(@Param("q") String q);
}

Author saved = authors.save(new Author(null, "Robert Martin"));      // id null → INSERT; trả về instance MỚI có id
`),
        p('Điểm khác lớn nhất là khái niệm <strong>aggregate</strong> (bài 23, DDD ở bài 71): bạn lưu và tải <em>cả cụm</em> qua <em>aggregate root</em>:'),
        code(J`
@Table("orders")
public record Order(@Id Long id,
                    Long customerId,
                    @MappedCollection(idColumn = "order_id") Set<OrderLine> lines) { }

@Table("order_lines")
public record OrderLine(String productName, int quantity) { }        // không có repository riêng

// save(order) → lưu Order và TOÀN BỘ OrderLine; khi cập nhật, các dòng con được xoá và chèn lại
`),
        ul([
          'Không có <code>@ManyToOne</code> kiểu đối tượng giữa các aggregate: tham chiếu qua <strong>id</strong> (<code>Long customerId</code>) hoặc <code>AggregateReference</code>. Điều này buộc ranh giới rõ ràng.',
          'Mỗi <code>save</code> trên aggregate ghi cả cụm: aggregate nên <em>nhỏ</em>; không đặt collection lớn bên trong.',
          'Tất cả là tường minh: muốn dữ liệu liên quan, bạn truy vấn nó. Không có N+1 "ngầm" vì không có lazy loading.',
        ]),
        note('Spring Data JDBC cũng có AOT repositories và dùng chung hệ thống transaction (<code>@Transactional</code>, bài 41) với JPA.'),

        h('4. Chọn công cụ nào?'),
        table(['', 'Spring Data JPA (Hibernate)', 'Spring Data JDBC', 'JdbcClient'], [
          ['Mô hình', 'Đồ thị đối tượng, persistence context', 'Aggregate, SQL đơn giản', 'Không có mô hình: SQL + ánh xạ'],
          ['Lazy loading / dirty checking', 'Có (mạnh nhưng dễ N+1, phức tạp)', 'Không', 'Không'],
          ['Cache cấp 1', 'Có', 'Không', 'Không'],
          ['Dễ đoán SQL', 'Trung bình (cần xem log)', 'Cao', 'Tuyệt đối (bạn viết)'],
          ['Hợp với', 'CRUD phong phú, mô hình nghiệp vụ phức tạp, tận dụng hệ sinh thái', 'Aggregate rõ ràng, đội muốn đơn giản', 'Báo cáo, truy vấn phức tạp, batch, tối ưu cụ thể'],
          ['Đường cong học', 'Dốc', 'Thấp', 'Thấp nhất'],
        ]),
        tip('Thực tế thường kết hợp: <strong>JPA</strong> cho ghi và đọc theo mô hình nghiệp vụ, <strong>JdbcClient</strong> cho các truy vấn báo cáo/đọc phức tạp. Không có luật bắt buộc dùng một công cụ cho cả ứng dụng.'),
        h3('Trộn JPA và JdbcClient trong cùng transaction'),
        p('Với JPA, <code>JpaTransactionManager</code> dùng chung connection với <code>JdbcClient</code> trong cùng transaction, nên cả hai thấy cùng dữ liệu đã commit. Nhưng có hai bẫy:'),
        code(J`
@Transactional
public void borrowAndReport(…) {
    loans.save(new Loan(…));                         // JPA: thay đổi còn nằm trong persistence context, CHƯA chạy INSERT

    entityManager.flush();                           // ép JPA đẩy INSERT xuống trước…
    long open = jdbcReports.countOpenLoans();        // …thì JdbcClient mới nhìn thấy dòng vừa thêm

    jdbc.sql("UPDATE items SET … WHERE …").update();  // ghi bằng JDBC: bỏ qua persistence context
    entityManager.clear();                           // …nên entity đã load có thể "cũ": xoá cache cấp 1 nếu sẽ đọc lại
}
`),
        warn('<strong>JPA ghi trễ (flush lúc commit hoặc trước truy vấn)</strong> và <strong>JdbcClient không biết persistence context</strong>: ghi bằng một bên và đọc bằng bên kia trong cùng transaction có thể cho kết quả "cũ". Hãy <code>flush()</code> trước khi truy vấn bằng JDBC và <code>clear()</code> sau khi ghi bằng JDBC, hoặc đơn giản dùng JdbcClient chỉ cho <strong>đọc báo cáo</strong>.'),
      ],
      summary: [
        '<code>JdbcClient</code>: SQL tham số hoá + ánh xạ record; tuyệt vời cho báo cáo và truy vấn phức tạp.',
        'Spring Data JDBC: aggregate, không lazy, không dirty checking; SQL dễ đoán.',
        'Chọn theo tác vụ: JPA cho CRUD mô hình phong phú, JDBC/JdbcClient cho báo cáo và kiểm soát SQL.',
        'Trộn JPA + JDBC: nhớ <code>flush()</code>/<code>clear()</code> quanh ranh giới giữa hai bên.',
      ],
      exercises: [
        { title: 'Báo cáo bằng JdbcClient', desc: 'Dùng JdbcClient viết ba báo cáo cho Thư viện: top 5 tài liệu mượn nhiều nhất, danh sách quá hạn theo hội viên (kèm số ngày trễ), số lượt mượn theo tháng và tổng luỹ kế. Mỗi báo cáo ánh xạ sang một <code>record</code>.', hint: 'Số ngày trễ: <code>(:today - due_on)</code> với kiểu <code>date</code> cho kết quả số nguyên trong PostgreSQL.' },
        { title: 'Spring Data JDBC cho một aggregate', desc: 'Thêm bảng <code>reading_lists</code> và <code>reading_list_items</code> và mô hình hoá bằng Spring Data JDBC (aggregate root + <code>@MappedCollection</code>). Quan sát câu SQL khi cập nhật danh sách (xoá và chèn lại).', hint: 'Bật log <code>org.springframework.jdbc.core=DEBUG</code> để xem SQL.' },
        { title: 'Bẫy flush', desc: 'Trong một transaction: <code>save</code> một Loan bằng JPA rồi đếm khoản mượn bằng JdbcClient <em>không</em> flush, rồi lặp lại có <code>flush()</code>. Giải thích sự khác biệt.', hint: 'Kết quả đầu thiếu một dòng vì INSERT chưa được gửi.' },
        { title: 'So sánh ba công cụ', desc: 'Cài đặt cùng một truy vấn "tên hội viên và số tài liệu đang mượn" bằng JPQL DTO, bằng Spring Data JDBC <code>@Query</code> và bằng JdbcClient. So sánh độ dài code, SQL được sinh ra, và độ dễ tối ưu.', hint: 'Lưu ý JPQL không hỗ trợ một số cú pháp của window function nâng cao.' },
      ],
      quiz: [
        { q: 'Tình huống nào hợp nhất với <code>JdbcClient</code>?', options: ['CRUD đơn giản cho một entity', 'Báo cáo nhiều JOIN/window function với SQL bạn kiểm soát', 'Lazy loading quan hệ', 'Khoá lạc quan'], answer: 1, explain: 'JdbcClient cho phép viết SQL thuần với tham số hoá an toàn và ánh xạ kết quả gọn.' },
        { q: 'Điểm đặc trưng của Spring Data JDBC so với JPA?', options: ['Có lazy loading mạnh hơn', 'Không persistence context, không dirty checking, không lazy: mỗi thao tác là SQL dễ đoán', 'Chỉ chạy với H2', 'Không hỗ trợ record'], answer: 1, explain: 'Tính đơn giản có chủ đích: aggregate được lưu/tải trọn vẹn qua aggregate root.' },
        { q: 'Trong cùng transaction, vì sao <code>JdbcClient</code> đôi khi không thấy dòng bạn vừa <code>save()</code> bằng JPA?', options: ['Vì khác database', 'Vì JPA chưa flush INSERT xuống database', 'Vì JdbcClient chỉ đọc cache', 'Vì cần restart'], answer: 1, explain: 'JPA ghi trễ; gọi <code>flush()</code> trước khi truy vấn bằng JDBC.' },
      ],
    },

    /* ───────────────────────── BÀI 44 ───────────────────────── */
    44: {
      time: '110 phút', level: 'Nâng cao',
      goals: [
        'Hiểu vai trò của cache và khi nào KHÔNG nên cache',
        'Dùng Spring Cache abstraction: @Cacheable, @CachePut, @CacheEvict, key, điều kiện, sync',
        'Cấu hình Redis làm cache (TTL, tiền tố khoá, serializer) và dùng Redis trực tiếp cho các bài toán khác',
        'Nhận biết và xử lý: invalidation, cache stampede, cache penetration, dữ liệu cũ, bẫy proxy',
      ],
      blocks: [
        h('1. Cache để làm gì, và giá phải trả'),
        p('<strong>Cache</strong> lưu kết quả đắt (truy vấn DB, gọi API) ở nơi truy cập nhanh để lần sau dùng lại. Đổi lại bạn nhận về vấn đề khó nhất của hệ thống: <strong>dữ liệu cũ (stale)</strong>.'),
        table(['Nên cache', 'Không nên cache (hoặc cẩn thận)'], [
          ['Dữ liệu đọc nhiều, ít thay đổi (danh mục, cấu hình, thông tin sản phẩm)', 'Dữ liệu thay đổi liên tục hoặc cần chính xác tuyệt đối (số dư, tồn kho cuối cùng)'],
          ['Kết quả tính toán/truy vấn tốn kém', 'Dữ liệu riêng theo từng người dùng nhưng dùng khoá chung (rò rỉ dữ liệu!)'],
          ['Phản hồi API bên ngoài có giới hạn tốc độ', 'Khi chưa đo được vấn đề hiệu năng: tối ưu sớm sinh phức tạp'],
        ]),
        tip('Quy tắc: <strong>đo trước, cache sau</strong>. Thường một index đúng hoặc sửa N+1 (bài 40) đem lại nhiều hơn cache, mà không có rủi ro dữ liệu cũ.'),

        h('2. Spring Cache abstraction'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-cache</artifactId>
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-data-redis</artifactId>        <!-- nơi lưu cache: Redis -->
</dependency>
`, { lang: 'xml' }),
        code(J`
@Configuration
@EnableCaching                                         // bật xử lý annotation cache (qua proxy, bài 22)
class CacheConfig { }

@Service
class ItemQueryService {

    @Cacheable(cacheNames = "items", key = "#id", unless = "#result == null")
    @Transactional(readOnly = true)
    public ItemResponse get(UUID id) {                 // lần đầu: chạy method; lần sau: lấy từ cache, KHÔNG chạy
        return repo.findById(id).map(this::toResponse).orElseThrow(() -> new ItemNotFoundException(id));
    }

    @CachePut(cacheNames = "items", key = "#result.id()")
    @Transactional
    public ItemResponse update(UUID id, UpdateItemRequest req) {     // luôn chạy, rồi GHI kết quả mới vào cache
        …
    }

    @CacheEvict(cacheNames = "items", key = "#id")
    @Transactional
    public void delete(UUID id) { … }                  // xoá mục khỏi cache

    @CacheEvict(cacheNames = "items", allEntries = true)
    public void clearAll() { }
}
`, { title: 'ItemQueryService.java' }),
        table(['Annotation', 'Hành vi'], [
          ['<code>@Cacheable</code>', 'Có trong cache thì trả về luôn và <strong>bỏ qua method</strong>; chưa có thì chạy method rồi lưu kết quả'],
          ['<code>@CachePut</code>', 'Luôn chạy method và cập nhật cache với kết quả'],
          ['<code>@CacheEvict</code>', 'Xoá một mục (hoặc <code>allEntries = true</code>)'],
          ['<code>@Caching</code>', 'Kết hợp nhiều thao tác cache trên một method'],
          ['<code>@CacheConfig(cacheNames = …)</code>', 'Giá trị mặc định cho cả class'],
        ]),
        ul([
          '<code>key</code>: biểu thức SpEL, ví dụ <code>"#id"</code>, <code>"#req.memberId + \':\' + #req.itemId"</code>. Mặc định dùng tham số method, hãy đặt tường minh khi có nhiều tham số.',
          '<code>condition</code>: chỉ cache khi đúng (đánh giá <em>trước</em> khi gọi); <code>unless</code>: không cache nếu đúng (đánh giá <em>sau</em>, có <code>#result</code>).',
          '<code>sync = true</code>: khi nhiều luồng cùng lỡ cache, chỉ <strong>một</strong> luồng tính, các luồng khác chờ (chống <em>cache stampede</em>).',
        ]),
        warn('Cache hoạt động qua <strong>proxy</strong> nên mắc chính bẫy ở bài 22/41: <code>this.get(id)</code> trong cùng class <em>không đi qua cache</em>; method <code>private</code> cũng vô hiệu. Gọi từ bean khác.'),

        h('3. Cấu hình Redis'),
        code(J`
docker run --name redis -p 6379:6379 -d redis:7-alpine
docker exec -it redis redis-cli ping            # → PONG
`, { lang: 'bash' }),
        code(J`
spring:
  data:
    redis:
      host: localhost
      port: 6379
      # password: §{REDIS_PASSWORD}           # production: đặt mật khẩu/TLS, không mở cổng ra Internet
  cache:
    type: redis
    redis:
      time-to-live: 10m                       # mọi mục tự hết hạn sau 10 phút
      cache-null-values: false                # đừng lưu null (xem cache penetration)
      key-prefix: "library::"
      use-key-prefix: true
`, { lang: 'yaml' }),
        note('Boot dùng client <strong>Lettuce</strong> mặc định. Thuộc tính cấu hình kết nối vẫn là <code>spring.data.redis.*</code>; ở Boot 4 starter tên là <code>spring-boot-starter-data-redis</code> với test starter <code>spring-boot-starter-data-redis-test</code> và <code>spring-boot-starter-cache</code> kèm <code>spring-boot-starter-cache-test</code>.'),
        h3('Serialization'),
        p('Redis lưu byte. Mặc định <code>RedisCacheManager</code> dùng <strong>serialization của JDK</strong>: DTO phải <code>implements Serializable</code>, dữ liệu trong Redis khó đọc, và <em>đổi cấu trúc class làm cache cũ đọc lỗi</em> khi triển khai phiên bản mới. Thường nên đổi sang <strong>JSON</strong> và đặt TTL riêng theo cache:'),
        code(J`
@Bean
RedisCacheManagerBuilderCustomizer cacheCustomizer() {
    var defaults = RedisCacheConfiguration.defaultCacheConfig()
            .entryTtl(Duration.ofMinutes(10))
            .disableCachingNullValues()
            .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(RedisSerializer.json()));

    return builder -> builder
            .cacheDefaults(defaults)
            .withCacheConfiguration("items", defaults.entryTtl(Duration.ofMinutes(5)))      // TTL riêng
            .withCacheConfiguration("reports", defaults.entryTtl(Duration.ofHours(1)));
}
`),
        warn('Tên và package chính xác của các lớp serializer JSON thay đổi theo phiên bản Spring Data Redis / Jackson (Boot 4 dùng Jackson 3, bài 36), và import của <code>RedisCacheManagerBuilderCustomizer</code> cũng có thể khác Boot 3: hãy để IDE gợi ý và đối chiếu tài liệu Spring Data Redis. Cũng đừng bật kiểu "default typing" cho phép nhúng tên class tuỳ ý vào dữ liệu cache khi Redis có thể bị can thiệp (bài 36).'),

        h('4. Dùng Redis trực tiếp'),
        p('Redis không chỉ là cache: nó là cấu trúc dữ liệu trong bộ nhớ, thao tác nguyên tử, tốc độ cao.'),
        table(['Cấu trúc', 'Ví dụ dùng'], [
          ['String (<code>opsForValue</code>)', 'Giá trị đơn, bộ đếm (<code>INCR</code>), cờ, token tạm với TTL'],
          ['Hash (<code>opsForHash</code>)', 'Đối tượng nhỏ nhiều trường'],
          ['List (<code>opsForList</code>)', 'Hàng đợi đơn giản'],
          ['Set (<code>opsForSet</code>)', 'Tập duy nhất (ai đã xem), giao/hợp'],
          ['Sorted Set (<code>opsForZSet</code>)', 'Bảng xếp hạng, hàng đợi ưu tiên theo thời gian'],
          ['Pub/Sub, Streams', 'Thông báo thời gian thực (bài 54–55 nói thêm)'],
        ]),
        code(J`
@Service
class RateLimiter {
    private final StringRedisTemplate redis;
    private final Clock clock;
    RateLimiter(StringRedisTemplate redis, Clock clock) { this.redis = redis; this.clock = clock; }

    /** Cho phép tối đa 100 yêu cầu/phút cho mỗi client. */
    boolean allow(String clientId) {
        long minute = clock.instant().getEpochSecond() / 60;
        String key = "rate:" + clientId + ":" + minute;
        Long count = redis.opsForValue().increment(key);           // nguyên tử: an toàn nhiều instance
        if (count != null && count == 1) {
            redis.expire(key, Duration.ofSeconds(70));              // dọn khoá cũ
        }
        return count != null && count <= 100;
    }
}
`, { title: 'Giới hạn tốc độ bằng INCR + EXPIRE' }),
        note('Ví dụ trên đủ để hiểu nguyên lý. Trong sản phẩm, việc <code>increment</code> rồi <code>expire</code> là hai lệnh tách rời (nếu tiến trình chết giữa chừng, khoá có thể không có TTL); nên gộp bằng script Lua hoặc dùng thư viện chuyên dụng. Redis cũng dùng cho <strong>session dùng chung</strong> giữa nhiều instance (<code>spring-boot-starter-session-data-redis</code>) và <strong>khoá phân tán</strong>: khoá phân tán rất dễ làm sai, hãy dùng thư viện đã được kiểm chứng (Redisson…) và luôn có TTL.'),

        h('5. Cạm bẫy của cache'),
        table(['Vấn đề', 'Mô tả', 'Hướng xử lý'], [
          ['<strong>Dữ liệu cũ</strong>', 'Cập nhật DB nhưng cache còn bản cũ', 'TTL ngắn; <code>@CacheEvict</code>/<code>@CachePut</code> khi ghi; chấp nhận độ trễ có chủ đích'],
          ['<strong>Evict trước commit</strong>', 'Cache bị xoá khi transaction chưa commit; luồng khác đọc DB (bản cũ) và nạp lại cache', 'Evict <em>sau commit</em> (<code>@TransactionalEventListener(AFTER_COMMIT)</code>, bài 41); TTL làm lưới an toàn'],
          ['<strong>Cache stampede</strong>', 'Mục nóng hết hạn, hàng nghìn request cùng tính lại', '<code>sync = true</code>; TTL có "jitter" ngẫu nhiên; làm nóng cache'],
          ['<strong>Cache penetration</strong>', 'Truy vấn khoá không tồn tại lặp lại, lần nào cũng chạm DB', 'Cache kết quả "không có" với TTL rất ngắn, hoặc Bloom filter; giới hạn tốc độ'],
          ['<strong>Khoá sai/rò rỉ dữ liệu</strong>', 'Khoá không chứa tenant/user nên người này thấy dữ liệu người kia', 'Thiết kế khoá cẩn thận; test'],
          ['<strong>Đối tượng khả biến</strong>', 'Sửa object lấy từ cache (cache cục bộ) làm đổi cả dữ liệu dùng chung', 'Cache DTO bất biến (record)'],
          ['<strong>Redis đầy</strong>', 'Hết bộ nhớ', 'Đặt <code>maxmemory</code> + chính sách loại bỏ (<code>allkeys-lru</code>); TTL cho mọi khoá'],
        ]),
        h3('Cache cục bộ với Caffeine'),
        code(J`
spring:
  cache:
    type: caffeine
    caffeine:
      spec: maximumSize=1000,expireAfterWrite=5m          # cần thêm thư viện com.github.ben-manes.caffeine:caffeine
`, { lang: 'yaml' }),
        p('Cache trong bộ nhớ của <em>chính JVM</em>: nhanh nhất (không qua mạng) nhưng <strong>mỗi instance một bản riêng</strong> nên nhiều instance có thể thấy dữ liệu khác nhau trong một lúc. Mô hình hai tầng (Caffeine nhỏ ngay trước Redis) cân bằng tốc độ và chia sẻ.'),
        tip('Kiểm chứng cache có tác dụng: Actuator/Micrometer có số liệu cache (bài 61: tìm metric <code>cache.gets</code> với nhãn <code>result=hit/miss</code>). Một cache với tỷ lệ trúng thấp chỉ làm code phức tạp thêm.'),
      ],
      summary: [
        'Cache đổi dữ liệu cũ lấy tốc độ: đo trước, cache sau; sửa N+1/index trước khi cache.',
        '<code>@Cacheable</code>/<code>@CachePut</code>/<code>@CacheEvict</code> + <code>@EnableCaching</code>; chú ý key, TTL, <code>sync</code>; hoạt động qua proxy.',
        'Redis: TTL, tiền tố khoá, không lưu null; serializer JSON thay vì JDK; có thể dùng trực tiếp cho đếm, giới hạn tốc độ, session.',
        'Các bẫy: stale, evict trước commit, stampede, penetration, khoá sai, đối tượng khả biến, Redis đầy.',
      ],
      exercises: [
        { title: 'Cache chi tiết tài liệu', desc: 'Chạy Redis bằng Docker, cache <code>GET /api/items/{id}</code> với TTL 5 phút, evict khi cập nhật/xoá. Chứng minh bằng log SQL rằng lần gọi thứ hai không chạm DB và bằng <code>redis-cli keys "*"</code> để xem khoá.', hint: 'Dùng <code>redis-cli ttl "library::items::&lt;id&gt;"</code> để xem thời gian còn lại.' },
        { title: 'Bẫy self-invocation của cache', desc: 'Gọi method <code>@Cacheable</code> từ method khác trong cùng class và chứng minh cache không hoạt động; sửa bằng cách tách bean.', hint: 'Cùng bản chất với <code>@Transactional</code> (bài 41).' },
        { title: 'Stampede', desc: 'Viết test chạy 200 luồng ảo cùng gọi một khoá chưa có trong cache (method giả lập chậm 500 ms). Đếm số lần method thật chạy khi <code>sync = false</code> và <code>sync = true</code>.', hint: 'Dùng <code>AtomicInteger</code> đếm số lần thực thi trong method.' },
        { title: 'Rate limiter', desc: 'Cài <code>RateLimiter</code> bằng Redis và áp dụng bằng một <code>Filter</code> cho <code>/api/**</code>: quá 100 yêu cầu/phút trả <code>429</code> kèm <code>Retry-After</code> (Problem Details).', hint: 'Kiểm tra bằng vòng lặp curl; bài 27 nói về 429 và Retry-After.' },
      ],
      quiz: [
        { q: 'Điều gì xảy ra với method <code>@Cacheable</code> khi mục đã có trong cache?', options: ['Method vẫn chạy rồi cập nhật cache', 'Method bị bỏ qua và trả giá trị từ cache', 'Ném exception', 'Xoá cache'], answer: 1, explain: '<code>@Cacheable</code> chặn lời gọi và trả kết quả đã lưu; chỉ <code>@CachePut</code> mới luôn chạy method.' },
        { q: 'Vì sao nên đặt TTL cho cache?', options: ['Để Redis chạy nhanh hơn', 'Làm lưới an toàn giới hạn thời gian dữ liệu cũ và tránh đầy bộ nhớ', 'Bắt buộc theo Spring', 'Để tạo khoá'], answer: 1, explain: 'Dù có evict, bug hay race vẫn có thể để lại dữ liệu cũ; TTL giới hạn tác hại.' },
        { q: '<code>sync = true</code> trên <code>@Cacheable</code> giúp chống vấn đề gì?', options: ['Cache penetration', 'Cache stampede: chỉ một luồng tính khi lỡ cache, các luồng khác chờ', 'Serialization', 'Memory leak'], answer: 1, explain: 'Tránh hàng loạt request cùng tính lại một mục nóng vừa hết hạn.' },
        { q: 'Vì sao serializer JDK mặc định của Redis cache có thể gây vấn đề khi triển khai phiên bản mới?', options: ['Chạy chậm', 'Đổi cấu trúc class làm dữ liệu cache cũ không đọc được', 'Không hỗ trợ record', 'Không có TTL'], answer: 1, explain: 'Dữ liệu serialize gắn với cấu trúc class; hãy dùng JSON ổn định và/hoặc làm sạch cache khi đổi lớn.' },
      ],
    },

    /* ───────────────────────── BÀI 45 ───────────────────────── */
    45: {
      time: '80 phút', level: 'Nâng cao (tuỳ chọn)',
      goals: [
        'Hiểu "polyglot persistence" và khi nào NoSQL thật sự hợp lý; mặc định vẫn là PostgreSQL',
        'Dùng Spring Data MongoDB: document, repository, index/TTL, các lưu ý của Boot 4',
        'Hiểu vai trò của Elasticsearch (tìm kiếm toàn văn) và cách giữ đồng bộ với database chính',
        'Biết giải pháp tìm kiếm ngay trong PostgreSQL trước khi thêm hệ thống mới',
      ],
      blocks: [
        h('1. Khi nào cần NoSQL?'),
        p('Mỗi hệ thống lưu trữ mới là thêm một thứ phải vận hành, sao lưu, bảo mật, giám sát, và đồng bộ. <strong>Hãy mặc định chọn PostgreSQL</strong>: nó xử lý quan hệ, JSON (<code>jsonb</code>), tìm kiếm toàn văn, hàng đợi đơn giản… tốt hơn nhiều người nghĩ. Chỉ thêm hệ thống khác khi có nhu cầu rõ ràng và đã đo.'),
        table(['Nhu cầu', 'Công cụ thường dùng', 'Ghi chú'], [
          ['Quan hệ, giao dịch, ràng buộc toàn vẹn', '<strong>PostgreSQL</strong>', 'Mặc định cho dữ liệu nghiệp vụ lõi'],
          ['Cache, bộ đếm, session, hàng đợi nhẹ', 'Redis (bài 44)', 'Dữ liệu tạm, nhanh'],
          ['Tài liệu linh hoạt, ghi nhiều, schema thay đổi liên tục', 'MongoDB', 'Nhật ký sự kiện, nội dung, cấu hình'],
          ['Tìm kiếm toàn văn, xếp hạng, gợi ý', 'Elasticsearch / OpenSearch', 'Là chỉ mục tìm kiếm, <em>không phải</em> nguồn dữ liệu gốc'],
          ['Chuỗi thời gian lớn, phân tích', 'TimescaleDB, ClickHouse…', 'Ngoài phạm vi khoá học'],
        ]),
        warn('<strong>Đừng chọn NoSQL chỉ vì "nhanh" hay "hiện đại".</strong> Bạn sẽ mất JOIN, giao dịch đa tài liệu (có điều kiện), ràng buộc khoá ngoại, và công cụ báo cáo SQL mà cả đội đều biết. Câu hỏi đúng là: <em>truy vấn nào PostgreSQL không đáp ứng được?</em>'),

        h('2. MongoDB'),
        p('MongoDB lưu <strong>tài liệu</strong> kiểu JSON (BSON) trong <em>collection</em>. Mỗi tài liệu có thể có cấu trúc khác nhau và lồng nhau.'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-data-mongodb</artifactId>
</dependency>
`, { lang: 'xml' }),
        code(J`
spring:
  mongodb:                                    # Boot 4: kết nối nay ở spring.mongodb.* (trước đây spring.data.mongodb.*)
    uri: mongodb://localhost:27017/library
    representation:
      uuid: standard                          # Boot 4/Spring Data MongoDB không còn mặc định UUID: HÃY đặt tường minh
  data:
    mongodb:
      auto-index-creation: true               # tự tạo index khai báo bằng annotation (mặc định tắt)
`, { lang: 'yaml' }),
        code(J`
docker run --name mongo -p 27017:27017 -d mongo:8
`, { lang: 'bash' }),
        code(J`
@Document("audit_events")
public record AuditEvent(
        @Id String id,
        @Indexed String type,                                   // index thường
        @Indexed(expireAfter = "30d") Instant at,               // TTL index: tự xoá sau 30 ngày
        Map<String, Object> data) { }                           // payload tự do

public interface AuditEventRepository extends MongoRepository<AuditEvent, String> {
    List<AuditEvent> findByTypeAndAtAfterOrderByAtDesc(String type, Instant since);
}

auditEvents.save(new AuditEvent(null, "LOAN_CREATED", Instant.now(clock), Map.of("loanId", id.toString())));
`, { title: 'Nhật ký sự kiện: ứng viên điển hình cho MongoDB' }),
        ul([
          '<strong>Mô hình hoá:</strong> <em>nhúng</em> (embed) dữ liệu luôn được đọc cùng nhau (địa chỉ trong hội viên); <em>tham chiếu</em> bằng id khi dữ liệu dùng chung hoặc lớn không giới hạn. Thiết kế theo <em>cách truy vấn</em>, không theo quan hệ.',
          '<code>MongoTemplate</code> và pipeline <code>Aggregation</code> cho truy vấn nâng cao; giao dịch đa tài liệu cần <em>replica set</em>.',
          'Dùng chung mã hoá/bảo mật như mọi database: xác thực bật, không mở cổng 27017 ra Internet.',
        ]),
        note('Ở Boot 4, thuộc tính kết nối MongoDB chuyển từ <code>spring.data.mongodb.*</code> sang <code>spring.mongodb.*</code>, và UUID/BigDecimal không còn được ánh xạ theo mặc định ngầm: hãy đặt cách biểu diễn tường minh để dữ liệu ghi bởi các phiên bản khác nhau nhất quán. Nếu bạn nâng cấp từ Boot 3, <code>spring-boot-properties-migrator</code> sẽ báo các khoá đã đổi (bài 31).'),

        h('3. Elasticsearch'),
        p('<strong>Elasticsearch</strong> (và nhánh OpenSearch) là <em>công cụ tìm kiếm</em> xây trên chỉ mục đảo: tìm theo từ khoá, bỏ dấu, từ gần đúng, xếp hạng theo độ liên quan, gợi ý, tổng hợp (facet). Nó <strong>không thay thế</strong> database: dùng nó như một bản sao chuyên cho tìm kiếm.'),
        code(J`
spring:
  elasticsearch:
    uris: http://localhost:9200
    # api-key: §{ES_API_KEY}                  # Boot 4 thêm spring.elasticsearch.api-key
`, { lang: 'yaml' }),
        code(J`
@Document(indexName = "items")                                  // Spring Data Elasticsearch
public class ItemDocument {
    @Id private String id;
    @Field(type = FieldType.Text, analyzer = "standard") private String title;
    @Field(type = FieldType.Keyword) private List<String> authors;
    …
}

public interface ItemSearchRepository extends ElasticsearchRepository<ItemDocument, String> {
    List<ItemDocument> findByTitle(String text);                // tìm toàn văn (text) trên title
}
`, { title: 'Chỉ mục tìm kiếm cho tài liệu' }),
        warn('Các lớp, kiểu dữ liệu và client của Elasticsearch/Spring Data Elasticsearch thay đổi nhiều giữa các phiên bản lớn: hãy dùng đúng phiên bản được Boot 4 quản lý và đối chiếu tài liệu Spring Data Elasticsearch trước khi viết code thật. Đoạn trên chỉ minh hoạ ý tưởng.'),
        h3('Giữ đồng bộ với database chính'),
        p('Đây là phần khó nhất, và là lỗi phổ biến nhất: <strong>ghi vào cả hai nơi trong code</strong> (dual write) dễ lệch dữ liệu khi một bên lỗi. Các cách đúng hơn:'),
        table(['Cách', 'Ý tưởng'], [
          ['<strong>Outbox pattern</strong>', 'Ghi sự kiện vào bảng <code>outbox</code> <em>cùng transaction</em> với dữ liệu; một tiến trình đọc outbox và cập nhật chỉ mục (bài 74)'],
          ['<strong>Change Data Capture (CDC)</strong>', 'Công cụ (Debezium) đọc log database và đẩy thay đổi sang chỉ mục'],
          ['<strong>Reindex định kỳ/toàn bộ</strong>', 'Đơn giản: dựng lại chỉ mục từ database; chấp nhận độ trễ'],
        ]),
        tip('Chỉ mục tìm kiếm <strong>luôn có thể dựng lại</strong> từ database gốc. Hãy thiết kế để việc reindex toàn bộ là một thao tác bình thường: nó là lưới an toàn khi có lệch.'),

        h('4. Trước khi thêm Elasticsearch: tìm kiếm trong PostgreSQL'),
        code(J`
-- Tìm toàn văn trong PostgreSQL với tsvector + chỉ mục GIN
CREATE EXTENSION IF NOT EXISTS unaccent;                       -- bỏ dấu tiếng Việt
CREATE EXTENSION IF NOT EXISTS pg_trgm;                        -- tìm gần đúng theo trigram

ALTER TABLE items ADD COLUMN search tsvector
    GENERATED ALWAYS AS (to_tsvector('simple', unaccent(title))) STORED;
CREATE INDEX idx_items_search ON items USING GIN (search);

SELECT id, title
FROM items
WHERE search @@ plainto_tsquery('simple', unaccent('clean code'))
ORDER BY ts_rank(search, plainto_tsquery('simple', unaccent('clean code'))) DESC
LIMIT 20;

-- Tìm "gõ sai chính tả" / chứa chuỗi con nhanh nhờ trigram
CREATE INDEX idx_items_title_trgm ON items USING GIN (title gin_trgm_ops);
SELECT title FROM items WHERE title % 'clen code';               -- giống nhau theo trigram
`, { lang: 'sql' }),
        note('Với vài trăm nghìn bản ghi và nhu cầu tìm kiếm vừa phải, PostgreSQL thường là đủ và <strong>nhất quán tức thì</strong> với dữ liệu gốc (không có độ trễ đồng bộ). Chỉ chuyển sang Elasticsearch khi cần xếp hạng phức tạp, facet, gợi ý, hoặc quy mô mà PostgreSQL không đáp ứng được.'),
      ],
      summary: [
        'Mặc định chọn PostgreSQL; chỉ thêm hệ thống khác khi có truy vấn thật sự không đáp ứng được.',
        'MongoDB phù hợp tài liệu linh hoạt, nhật ký sự kiện; Boot 4: <code>spring.mongodb.*</code>, đặt rõ UUID representation.',
        'Elasticsearch là chỉ mục tìm kiếm có thể dựng lại, không phải nguồn dữ liệu gốc; đồng bộ bằng outbox/CDC, không dual write.',
        'PostgreSQL có tìm kiếm toàn văn và trigram đủ cho nhiều trường hợp.',
      ],
      exercises: [
        { title: 'Nhật ký kiểm toán với MongoDB', desc: 'Chạy MongoDB bằng Docker, lưu <code>AuditEvent</code> mỗi khi có khoản mượn, truy vấn theo loại và thời gian, và kiểm tra TTL index hoạt động (dùng TTL ngắn để thử).', hint: 'TTL monitor của MongoDB chạy khoảng mỗi 60 giây nên cần chờ.' },
        { title: 'Tìm kiếm trong PostgreSQL', desc: 'Thêm cột <code>search</code> và index GIN cho <code>items</code> như trên (qua migration Flyway), cài <code>GET /api/items?query=</code> dùng nó và so sánh với <code>ILIKE</code> trên 100.000 dòng bằng <code>EXPLAIN ANALYZE</code>.', hint: 'Extension phải được tạo bởi tài khoản có quyền; dùng image <code>postgres</code> chính thức là sẵn.' },
        { title: 'Thiết kế đồng bộ', desc: 'Vẽ sơ đồ và mô tả bằng lời cách giữ chỉ mục Elasticsearch đồng bộ với bảng <code>items</code> bằng outbox pattern: bảng outbox, tiến trình publish, xử lý lỗi và trùng lặp (idempotent).', hint: 'Đọc trước bài 74. Mỗi sự kiện cần id để xử lý lặp lại an toàn.' },
        { title: 'Quyết định kiến trúc', desc: 'Với ba yêu cầu: (a) lưu nhật ký sự kiện 10 triệu bản ghi/ngày, (b) tìm sách theo từ khoá có xếp hạng, (c) ghi nhận ai đang online; chọn công cụ lưu trữ cho từng việc và giải thích lý do (và cái giá phải trả).', hint: 'Đừng quên phương án "chỉ dùng PostgreSQL" và tại sao bạn bác bỏ hoặc chấp nhận nó.' },
      ],
      quiz: [
        { q: 'Câu hỏi đúng khi cân nhắc thêm một database NoSQL?', options: ['Cái nào nhanh nhất?', 'Truy vấn/yêu cầu nào PostgreSQL không đáp ứng được và đã đo?', 'Cái nào mới nhất?', 'Cái nào có logo đẹp?'], answer: 1, explain: 'Mỗi hệ thống thêm là một gánh nặng vận hành và đồng bộ; cần lý do cụ thể.' },
        { q: 'Vì sao "dual write" (ghi cả database và Elasticsearch trong code) nguy hiểm?', options: ['Chạy chậm', 'Một bên lỗi làm hai nơi lệch dữ liệu, không có transaction chung', 'Elasticsearch cấm', 'Gây lỗi biên dịch'], answer: 1, explain: 'Dùng outbox hoặc CDC để sự thay đổi được ghi nhận nhất quán trước rồi mới lan sang chỉ mục.' },
        { q: 'Ở Boot 4, thuộc tính kết nối MongoDB nằm ở đâu?', options: ['<code>spring.data.mongodb.*</code> như cũ', '<code>spring.mongodb.*</code>', '<code>mongo.*</code>', '<code>spring.nosql.*</code>'], answer: 1, explain: 'Các thuộc tính kết nối chuyển sang <code>spring.mongodb.*</code>; một số thuộc tính của Spring Data vẫn ở <code>spring.data.mongodb.*</code>.' },
      ],
    },

    /* ───────────────────────── BÀI 46 ───────────────────────── */
    46: {
      time: '120 phút', level: 'Nâng cao',
      goals: [
        'Hiểu vì sao test tầng dữ liệu cần database thật (không dùng H2 thay thế) và dùng Testcontainers cho điều đó',
        'Viết test repository với @DataJpaTest + PostgreSQL trong container, kiểm tra cả migration Flyway',
        'Kiểm thử ràng buộc, khoá lạc quan, đồng thời, và phát hiện N+1 bằng thống kê Hibernate',
        'Chia sẻ container giữa test để nhanh; hiểu bẫy @Transactional trong test',
      ],
      blocks: [
        h('1. Vì sao không dùng H2?'),
        p('H2 (database trong bộ nhớ) từng là lựa chọn phổ biến vì nhanh và không cần cài. Nhưng nó <strong>không phải PostgreSQL</strong>: khác cú pháp (<code>ILIKE</code>, <code>RETURNING</code>, partial index, <code>jsonb</code>, window function), khác hành vi khoá và transaction, khác kiểu dữ liệu. Test xanh trên H2 mà đỏ trên production là chuyện thường.'),
        table(['', 'H2 / in-memory', 'Testcontainers + PostgreSQL thật'], [
          ['Độ tin cậy', 'Thấp: khác database thật', '<strong>Cao</strong>: cùng engine với production'],
          ['Migration Flyway', 'Phải viết SQL tương thích cả hai', 'Chạy đúng migration thật'],
          ['Partial unique index (bài 41)', 'Không hỗ trợ giống nhau', 'Có: test được quy tắc "một khoản mượn mở"'],
          ['Tốc độ khởi động', 'Rất nhanh', 'Vài giây một lần (chia sẻ container giữa các test)'],
          ['Cần Docker', 'Không', 'Có'],
        ]),
        note('<strong>Testcontainers</strong> khởi động container Docker thật ngay trong lúc chạy test và dọn dẹp sau khi xong. Boot 4 dùng <strong>Testcontainers 2.x</strong>.'),

        h('2. Thiết lập'),
        code(J`
<dependencies>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-data-jpa-test</artifactId>        <!-- @DataJpaTest, TestEntityManager… -->
    <scope>test</scope>
  </dependency>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-testcontainers</artifactId>               <!-- @ServiceConnection (Boot ↔ Testcontainers) -->
    <scope>test</scope>
  </dependency>
  <dependency>
    <groupId>org.testcontainers</groupId>
    <artifactId>testcontainers-junit-jupiter</artifactId>             <!-- Testcontainers 2.x: tiền tố "testcontainers-" -->
    <scope>test</scope>
  </dependency>
  <dependency>
    <groupId>org.testcontainers</groupId>
    <artifactId>testcontainers-postgresql</artifactId>
    <scope>test</scope>
  </dependency>
</dependencies>
`, { lang: 'xml' }),
        warn('<strong>Testcontainers 2.0 đổi tên artifact và package</strong> so với 1.x: mọi module có tiền tố <code>testcontainers-</code> (ví dụ <code>testcontainers-postgresql</code>, <code>testcontainers-junit-jupiter</code>), và các lớp container chuyển sang <code>org.testcontainers.&lt;module&gt;</code> (<code>PostgreSQLContainer</code> nằm ở <code>org.testcontainers.postgresql</code>, và không còn tham số kiểu generic hay constructor mặc định). Hỗ trợ JUnit 4 đã bị gỡ. Bài viết cũ dùng <code>org.testcontainers.containers.PostgreSQLContainer&lt;?&gt;</code> sẽ không chạy nguyên văn.'),
        note('Tên artifact/starter Testcontainers trong Boot 4 và package chính xác của <code>@ServiceConnection</code>, <code>@DataJpaTest</code>, <code>TestEntityManager</code> theo quy ước module hoá (<code>org.springframework.boot.&lt;công nghệ&gt;.test…</code>) có thể khác Boot 3: <strong>hãy để IDE gợi ý import</strong> và kiểm tra tài liệu Boot 4 cho phần Testcontainers.'),

        h('3. Container dùng chung cho các test'),
        code(J`
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfig {

    @Bean
    @ServiceConnection                                       // Boot tự cấu hình DataSource trỏ vào container này
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:17");        // cùng phiên bản với production
    }
}
`, { title: 'src/test/java/…/TestcontainersConfig.java' }),
        p('<code>@ServiceConnection</code> nối container với <code>spring.datasource.*</code> mà bạn không phải viết cấu hình tay. Cách cũ vẫn dùng được và hữu ích để hiểu bên dưới có gì:'),
        code(J`
@Testcontainers
class PostgresIT {

    @Container
    static final PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");     // static: dùng chung cho cả lớp test

    @DynamicPropertySource                                                                   // đặt thuộc tính lúc chạy
    static void datasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }
}
`),
        ul([
          'Container khai báo <strong>static</strong> được khởi động một lần trước mọi test và dừng sau test cuối; container <em>instance</em> thì khởi động lại cho từng test (chậm).',
          'Spring <strong>cache ngữ cảnh</strong> giữa các lớp test cùng cấu hình. Dùng chung một <code>TestcontainersConfig</code> (qua <code>@Import</code>) giúp cả bộ test chỉ khởi động <strong>một</strong> PostgreSQL.',
          'Muốn tái sử dụng container giữa các lần chạy lệnh (phát triển cục bộ): bật <code>testcontainers.reuse.enable=true</code> trong <code>~/.testcontainers.properties</code> và gọi <code>.withReuse(true)</code>; <strong>không</strong> dùng trên CI.',
          '<code>@Testcontainers(disabledWithoutDocker = true)</code> bỏ qua thay vì làm hỏng test khi máy không có Docker.',
        ]),

        h('4. @DataJpaTest'),
        p('<code>@DataJpaTest</code> là <strong>test slice</strong>: chỉ nạp phần JPA (entity, repository, Flyway, DataSource), không nạp controller hay service, nên nhanh. Mỗi test chạy trong một <strong>transaction được rollback</strong> sau khi xong nên dữ liệu không rò rỉ giữa các test.'),
        code(J`
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)    // KHÔNG thay bằng H2: dùng PostgreSQL của container
@Import(TestcontainersConfig.class)
class LoanRepositoryTest {

    @Autowired LoanRepository loans;
    @Autowired MemberRepository members;
    @Autowired ItemRepository items;
    @Autowired TestEntityManager em;

    @Test
    void rejectsSecondOpenLoanForSameItem() {
        Member an = members.save(new Member("An", "an@example.com"));
        Member binh = members.save(new Member("Bình", "binh@example.com"));
        Item book = items.save(new Item("Clean Code", 14));

        loans.saveAndFlush(new Loan(an, book, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 15)));

        assertThatThrownBy(() ->
                loans.saveAndFlush(new Loan(binh, book, LocalDate.of(2026, 12, 2), LocalDate.of(2026, 12, 16))))
            .isInstanceOf(DataIntegrityViolationException.class);                  // partial unique index (bài 41, 42)
    }

    @Test
    void findsOverdueLoans() {
        …
        List<Loan> overdue = loans.findOverdue(LocalDate.of(2026, 12, 20));
        assertThat(overdue).extracting(l -> l.getMember().getName()).containsExactly("An");
    }
}
`, { title: 'LoanRepositoryTest.java' }),
        note('Khi context khởi động, Flyway chạy <strong>toàn bộ migration</strong> trên PostgreSQL trong container rồi Hibernate <code>validate</code>: nếu entity lệch schema hoặc một migration hỏng, <em>mọi test này đỏ ngay</em>. Đó là bài kiểm thử migration miễn phí, đúng như bài 42 đã hứa.'),
        h3('Kiểm thử khoá lạc quan'),
        code(J`
@Test
void detectsConcurrentModification() {
    UUID id = items.saveAndFlush(new Item("Clean Code", 14)).getId();
    em.clear();

    Item first = items.findById(id).orElseThrow();
    em.detach(first);                                            // bản của "người dùng A"
    Item second = items.findById(id).orElseThrow();              // bản của "người dùng B"

    second.rename("Clean Code 2nd");
    items.saveAndFlush(second);                                  // B lưu trước → version tăng

    first.rename("Clean Code (A)");
    assertThatThrownBy(() -> items.saveAndFlush(first))          // A lưu bằng version cũ
        .isInstanceOf(ObjectOptimisticLockingFailureException.class);
}
`),

        h('5. Phát hiện N+1 bằng test'),
        p('Dựa vào <em>mắt đọc log</em> thì N+1 sẽ quay lại. Hãy biến nó thành <strong>test tự động</strong> bằng thống kê của Hibernate:'),
        code(J`
spring:
  jpa:
    properties:
      hibernate:
        generate_statistics: true                # chỉ bật ở cấu hình test (src/test/resources/application.yml)
`, { lang: 'yaml' }),
        code(J`
@Autowired EntityManagerFactory emf;

@Test
void listingOpenLoansUsesAtMostTwoQueries() {
    // Chuẩn bị: 30 khoản mượn
    …
    em.flush();
    em.clear();                                               // quan trọng: xoá cache cấp 1 để truy vấn thật sự chạm DB

    Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
    stats.clear();

    List<OpenLoanRow> rows = loans.findOpenRows();           // use case cần đo

    assertThat(rows).hasSize(30);
    assertThat(stats.getPrepareStatementCount())             // số câu SQL đã chuẩn bị
        .as("số truy vấn SQL").isLessThanOrEqualTo(2);        // nếu ai đó vô tình gây N+1 → 31 → test đỏ
}
`),
        tip('Đặt giới hạn truy vấn cho các use case nóng (danh sách, báo cáo). Khi ai đó đổi quan hệ thành EAGER hoặc xoá <code>@EntityGraph</code>, test sẽ báo ngay trong PR thay vì chờ production chậm.'),

        h('6. Cạm bẫy khi test với transaction'),
        ul([
          '<strong>Rollback che giấu lỗi lúc commit.</strong> Ràng buộc DB (UNIQUE, FK, CHECK) chỉ được kiểm tra khi INSERT/UPDATE <em>thực sự được gửi</em> (flush). Test không bao giờ commit nên dễ bỏ sót: dùng <code>saveAndFlush</code>/<code>em.flush()</code> như ví dụ trên.',
          '<strong>Test trong transaction nên lazy loading luôn chạy được</strong>, che giấu <code>LazyInitializationException</code> sẽ xảy ra ở production. Với use case ở tầng service, test qua service (nằm ngoài transaction test) hoặc đặt <code>@Transactional(propagation = NOT_SUPPORTED)</code> cho test đó.',
          '<strong>Cache cấp 1</strong> khiến <code>findById</code> sau khi <code>save</code> trả cùng object mà không chạm DB: gọi <code>em.flush(); em.clear();</code> trước khi đọc lại nếu muốn kiểm tra thực sự những gì nằm trong database.',
          '<strong>Test đồng thời</strong> (hai request mượn cùng một sách) cần <em>nhiều transaction thật</em>, tức là không thể dùng test <code>@Transactional</code>: viết thành integration test <code>@SpringBootTest</code> dọn dữ liệu thủ công (<code>@Sql</code> hoặc xoá bảng).',
        ]),
        code(J`
// Integration test đầy đủ: ngữ cảnh Spring + PostgreSQL thật + MockMvc, KHÔNG có transaction bao ngoài
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class BorrowConcurrencyIT {

    @Autowired LoanService loanService;
    @Autowired JdbcClient jdbc;

    @BeforeEach
    void clean() { jdbc.sql("TRUNCATE loans, item_authors, items, members, authors CASCADE").update(); }

    @Test
    void onlyOneOfManyConcurrentBorrowersSucceeds() throws Exception {
        UUID itemId = …; var memberIds = …;                          // 20 hội viên đã tạo sẵn
        var success = new AtomicInteger();
        var conflicts = new AtomicInteger();

        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {       // bài 19
            var start = new CountDownLatch(1);
            for (UUID memberId : memberIds) {
                executor.submit(() -> {
                    start.await();
                    try { loanService.borrow(memberId, itemId); success.incrementAndGet(); }
                    catch (ItemUnavailableException e) { conflicts.incrementAndGet(); }
                    return null;
                });
            }
            start.countDown();
        }
        assertThat(success).hasValue(1);
        assertThat(conflicts).hasValue(19);
    }
}
`),

        h('7. Redis trong test'),
        code(J`
@TestConfiguration(proxyBeanMethods = false)
class RedisTestConfig {
    @Bean
    @ServiceConnection(name = "redis")                       // Boot nhận ra đây là Redis để cấu hình spring.data.redis.*
    GenericContainer<?> redis() {
        return new GenericContainer<>(DockerImageName.parse("redis:7-alpine")).withExposedPorts(6379);
    }
}
`),
        p('Với Redis, kiểm tra <em>hành vi cache</em> chứ không kiểm tra Redis: lần gọi thứ hai không chạm repository (<code>verify(repo, times(1))</code> với <code>@MockitoBean</code>, bài 59), và sau khi cập nhật thì cache được làm mới.'),
        note('Trong Boot 4, <code>@MockBean</code>/<code>@SpyBean</code> đã được thay bằng <code>@MockitoBean</code>/<code>@MockitoSpyBean</code> (chỉ đặt trên field của lớp test). Bài 59 trình bày đầy đủ.'),
        tip('Chạy test trong CI cần Docker: các runner Linux của GitHub Actions có sẵn Docker nên Testcontainers chạy ngay (bài 66). Giữ <strong>một PostgreSQL dùng chung</strong> cho cả bộ test để tiết kiệm thời gian; dọn dữ liệu bằng rollback (<code>@DataJpaTest</code>) hoặc <code>TRUNCATE</code> (integration test).'),
      ],
      summary: [
        'Test tầng dữ liệu bằng chính PostgreSQL (Testcontainers), không dùng H2: bắt được lỗi khác biệt SQL và kiểm tra migration thật.',
        'Boot 4 + Testcontainers 2.x: artifact tiền tố <code>testcontainers-</code>, <code>org.testcontainers.postgresql.PostgreSQLContainer</code>; <code>@ServiceConnection</code> hoặc <code>@DynamicPropertySource</code>.',
        '<code>@DataJpaTest</code> + <code>Replace.NONE</code> + <code>@Import(TestcontainersConfig)</code>; container static/dùng chung để nhanh.',
        'Test ràng buộc, khoá lạc quan, và đếm truy vấn bằng Hibernate Statistics để chặn N+1.',
        'Đề phòng bẫy: rollback che lỗi commit, lazy loading luôn chạy trong test, cache cấp 1; test đồng thời cần nhiều transaction thật.',
      ],
      exercises: [
        { title: 'Container đầu tiên', desc: 'Thêm <code>TestcontainersConfig</code> và viết <code>@DataJpaTest</code> lưu và đọc một <code>Member</code>. Kiểm tra bằng log rằng Flyway chạy migration trong container trước khi test chạy.', hint: 'Nếu import không tìm thấy, để IDE gợi ý theo cấu trúc package của Boot 4 (module hoá).' },
        { title: 'Ràng buộc có thật', desc: 'Viết test chứng minh: email trùng bị từ chối, hai khoản mượn mở cho cùng một tài liệu bị từ chối (partial unique index), và <code>loan_days = 0</code> vi phạm <code>CHECK</code>. Dùng <code>saveAndFlush</code>.', hint: 'Mỗi trường hợp mong đợi <code>DataIntegrityViolationException</code>.' },
        { title: 'Bẫy transaction trong test', desc: 'Bỏ <code>flush</code> khỏi test ràng buộc ở trên và quan sát test vẫn xanh dù vi phạm (vì chưa gửi SQL). Giải thích vì sao và sửa.', hint: 'Test <code>@Transactional</code> mặc định rollback nên không bao giờ commit/flush nếu bạn không yêu cầu.' },
        { title: 'Chốt chặn N+1', desc: 'Viết test đếm truy vấn cho <code>GET /api/items</code> (danh sách có tác giả) với 50 sách × 3 tác giả. Cố tình bỏ <code>@EntityGraph</code> để thấy test đỏ rồi khôi phục.', hint: 'Kiểm tra giới hạn như <code>isLessThanOrEqualTo(3)</code>; nhớ <code>em.clear()</code> trước khi đo.' },
      ],
      quiz: [
        { q: 'Vì sao nên test repository với PostgreSQL thật thay vì H2?', options: ['Vì H2 bị cấm', 'Vì H2 khác PostgreSQL về cú pháp, ràng buộc, hành vi nên test xanh vẫn có thể hỏng ở production', 'Vì PostgreSQL nhanh hơn', 'Vì Docker bắt buộc'], answer: 1, explain: 'Cùng engine với production cho độ tin cậy cao và kiểm thử được migration, partial index…' },
        { q: 'Vì sao test ràng buộc UNIQUE trong <code>@DataJpaTest</code> cần <code>saveAndFlush</code>?', options: ['Để chạy nhanh hơn', 'Vì test bị rollback và INSERT chỉ được gửi khi flush; không flush thì không có lỗi ràng buộc', 'Vì H2 yêu cầu', 'Không cần'], answer: 1, explain: 'Ràng buộc DB chỉ kiểm tra khi câu SQL thật sự chạy.' },
        { q: 'Cách làm container PostgreSQL chỉ khởi động một lần cho cả bộ test?', options: ['Khai báo container instance trong mỗi test', 'Dùng một cấu hình/container static dùng chung và để Spring cache ngữ cảnh', 'Chạy lại Docker mỗi test', 'Không thể'], answer: 1, explain: 'Container static (hoặc cấu hình dùng chung được import) khởi động một lần và được tái sử dụng.' },
        { q: 'Test đồng thời "20 người mượn cùng một cuốn" vì sao không thể dùng test <code>@Transactional</code>?', options: ['Vì quá chậm', 'Vì cần nhiều transaction thật chạy song song; test <code>@Transactional</code> chỉ có một transaction bao ngoài và rollback', 'Vì thiếu Docker', 'Vì Testcontainers cấm'], answer: 1, explain: 'Hãy viết integration test không có transaction bao ngoài và tự dọn dữ liệu.' },
      ],
    },

    /* ─────────────────────── DỰ ÁN GIAI ĐOẠN 5 ─────────────────────── */
    p5: {
      time: '14–18 giờ', level: 'Tổng hợp',
      project: true,
      goals: [
        'Thay lưu trữ bộ nhớ của Library API (Giai đoạn 4) bằng PostgreSQL qua Spring Data JPA, với schema do Flyway quản lý',
        'Áp dụng quan hệ, tránh N+1, transaction, khoá lạc quan, ràng buộc DB, báo cáo bằng JdbcClient, cache Redis',
        'Kiểm thử toàn bộ bằng Testcontainers (PostgreSQL và Redis), kể cả kịch bản đồng thời và chốt chặn N+1',
      ],
      blocks: [
        h('1. Đề bài'),
        p('Nâng cấp <strong>Library API</strong> ở dự án Giai đoạn 4: đưa dữ liệu vào <strong>PostgreSQL</strong>, giữ nguyên hợp đồng API (đường dẫn, DTO, Problem Details, versioning). Controller và DTO <strong>không được đổi</strong> chỉ vì lưu trữ đổi: đó là bằng chứng bạn đã tách tầng đúng (Controller → Service → Repository).'),

        h('2. Yêu cầu'),
        h3('A. Schema và migration'),
        ul([
          '<code>spring-boot-starter-flyway</code>; <code>ddl-auto: validate</code>; migration <code>V1</code> tạo <code>members</code>, <code>authors</code>, <code>items</code>, <code>item_authors</code>, <code>loans</code> đúng như bài 42 (PK, FK, UNIQUE, CHECK, index cho khoá ngoại).',
          '<code>V2</code>: thêm <code>isbn</code> (unique khi không null). <code>V3</code>: partial unique index <code>uq_open_loan_per_item</code>. Mỗi thay đổi sau đó là một migration mới, không sửa file cũ.',
          'Docker Compose cho PostgreSQL (và Redis) ở môi trường dev; cấu hình qua biến môi trường, không có bí mật trong repo.',
        ]),
        h3('B. Entity và repository'),
        ul([
          'Entity <code>Member</code>, <code>Author</code>, <code>Item</code>, <code>Loan</code> (class thường, constructor <code>protected</code>, equals/hashCode theo id, <code>@Version</code> cho <code>Item</code> và <code>Member</code>, enum <code>STRING</code>, <code>Instant</code>/<code>LocalDate</code>). Id <code>Item</code>/<code>Loan</code> là <code>UUID</code> để giữ API id kiểu chuỗi.',
          'Quan hệ: N-N <code>Item</code>–<code>Author</code>; N-1 <code>Loan</code> → <code>Member</code>, <code>Item</code> (mọi <code>@ManyToOne</code> <strong>LAZY</strong>). Không cascade REMOVE trên dữ liệu dùng chung. Không ánh xạ collection không giới hạn.',
          'Repository: query method, <code>@Query</code>, <code>Page</code> cho <code>GET /api/items</code>, projection/DTO cho danh sách, <code>@EntityGraph</code> hoặc <code>join fetch</code> để tải tác giả. <code>spring.jpa.open-in-view: false</code>.',
          'API versioning (bài 35): v1.0 trả <code>author</code> (tác giả đầu tiên), v1.1+ trả <code>authors</code> (danh sách) từ quan hệ N-N.',
        ]),
        h3('C. Nghiệp vụ, transaction, đồng thời'),
        ul([
          '<code>LoanService.borrow</code> và <code>returnLoan</code> là <code>@Transactional</code>; xử lý giới hạn mượn (từ <code>LibraryProperties</code>) và tiền phạt dùng <code>Clock</code>.',
          '<strong>Hai người mượn cùng một tài liệu đồng thời: đúng một người thành công</strong>, người kia nhận 409 — nhờ partial unique index và <code>saveAndFlush</code> + bắt <code>DataIntegrityViolationException</code>, không nhờ <code>if</code> trong code.',
          '<code>@Version</code> + ánh xạ <code>ObjectOptimisticLockingFailureException</code> → 409 Problem Details khi sửa đồng thời một tài liệu.',
          'Email thông báo (nếu làm) gửi bằng <code>@TransactionalEventListener(AFTER_COMMIT)</code>.',
        ]),
        h3('D. Báo cáo và cache'),
        ul([
          'Ba báo cáo bằng <code>JdbcClient</code> + record: top 5 tài liệu mượn nhiều nhất, quá hạn theo hội viên, lượt mượn theo tháng kèm tổng luỹ kế (window function). Endpoint <code>GET /api/reports/…</code>.',
          'Redis cache cho <code>GET /api/items/{id}</code> (TTL 5 phút, serializer JSON, không cache null, evict khi cập nhật/xoá). Cache báo cáo nặng (TTL dài hơn). Evict sau commit hoặc dựa vào TTL và giải thích lựa chọn của bạn.',
        ]),
        h3('E. Kiểm thử (Testcontainers)'),
        ul([
          '<code>TestcontainersConfig</code> dùng chung (<code>@ServiceConnection</code>): PostgreSQL 17 (và Redis); cả bộ test chỉ khởi động mỗi container một lần.',
          '<code>@DataJpaTest</code> với PostgreSQL thật: query method, ràng buộc (email trùng, một khoản mượn mở, CHECK), khoá lạc quan, phân trang, projection.',
          '<strong>Test N+1</strong> bằng Hibernate Statistics cho danh sách tài liệu và danh sách khoản mượn mở (giới hạn ≤ 3 truy vấn).',
          '<strong>Integration test đồng thời</strong>: 20 luồng ảo cùng mượn một tài liệu → 1 thành công, 19 nhận 409.',
          'Test cache: lần gọi thứ hai không chạm repository; sau khi cập nhật thì dữ liệu mới được trả.',
          'Test migration: ngữ cảnh khởi động thành công với <code>validate</code> trên database trống là đủ chứng minh migration đầy đủ.',
        ]),

        h('3. Cấu trúc đề xuất'),
        code(J`
library/
├── compose.yaml                               postgres + redis (dev)
├── src/main/resources/
│   ├── application.yml, application-dev.yml
│   └── db/migration/  V1__init_schema.sql  V2__add_item_isbn.sql  V3__unique_open_loan_per_item.sql
├── src/main/java/com/example/library/
│   ├── item/    Item, Author, ItemRepository, ItemService, ItemController, DTO…
│   ├── member/  Member, MemberRepository, …
│   ├── loan/    Loan, LoanRepository, LoanService, …
│   ├── report/  ReportRepository (JdbcClient), ReportService, ReportController
│   └── common/  CacheConfig, ApiExceptionHandler, …
└── src/test/java/…
    ├── TestcontainersConfig.java
    ├── item/ItemRepositoryTest.java
    ├── loan/LoanRepositoryTest.java, BorrowConcurrencyIT.java
    └── report/ReportRepositoryTest.java
`, { lang: 'text' }),

        h('4. Lộ trình thực hiện'),
        table(['Chặng', 'Việc cần làm', 'Thời gian gợi ý'], [
          ['1', 'Compose + Flyway V1–V3 + entity + repository; thay <code>InMemory…</code> bằng JPA; API chạy lại như cũ', '4 giờ'],
          ['2', 'Quan hệ N-N tác giả, versioning v1.0/v1.1, <code>@EntityGraph</code>, phân trang, <code>open-in-view=false</code>', '3 giờ'],
          ['3', 'Transaction, đồng thời (partial index, <code>@Version</code>), ánh xạ lỗi → 409', '3 giờ'],
          ['4', 'Báo cáo bằng JdbcClient; Redis cache + cấu hình serializer/TTL', '3 giờ'],
          ['5', 'Testcontainers: repository, ràng buộc, N+1, đồng thời, cache; README, tag', '4 giờ'],
        ]),

        h('5. Tiêu chí tự đánh giá'),
        ul([
          'Clone repo, <code>docker compose up -d</code>, <code>./mvnw clean verify</code> xanh; mọi lời gọi cũ trong <code>requests.http</code> của giai đoạn 4 vẫn cho cùng kết quả.',
          'Controller và DTO không thay đổi (hoặc thay đổi tối thiểu có lý do) so với bản bộ nhớ.',
          'Không còn câu SQL lặp lại ở danh sách tài liệu và danh sách khoản mượn mở (test N+1 chứng minh).',
          'Không có <code>LazyInitializationException</code>; không trả entity ra ngoài API; <code>open-in-view</code> tắt.',
          'Hai request mượn cùng một sách đồng thời: chính xác một thành công (test chứng minh, không phải hy vọng).',
          'Flyway: không có migration nào bị sửa sau khi commit; <code>ddl-auto: validate</code> không báo lỗi.',
          'Cache có tỷ lệ trúng đo được và dữ liệu không bị cũ sau khi cập nhật (hoặc có TTL được giải thích).',
          'Không có mật khẩu/key trong Git; <code>docker-compose</code> chỉ chứa mật khẩu dev rõ ràng là để học.',
        ]),
        h3('Mở rộng'),
        ul([
          'Chuyển phân trang danh sách tài liệu sang keyset bằng <code>Window</code>/<code>ScrollPosition.keyset()</code> và so sánh với offset trên 1 triệu dòng.',
          'Tìm kiếm toàn văn bằng PostgreSQL (<code>tsvector</code> + GIN + <code>unaccent</code>) qua migration; so sánh với <code>ILIKE</code> bằng <code>EXPLAIN ANALYZE</code>.',
          'Dynamic filter bằng Specification (<code>PredicateSpecification</code> của Spring Data JPA 4) cho <code>GET /api/items?author=&available=</code>.',
          'Ghi nhật ký kiểm toán vào MongoDB (TTL index) mỗi khi tạo/trả khoản mượn.',
          'Thử Liquibase thay Flyway trong một branch riêng và so sánh trải nghiệm.',
          'Caffeine (L1) + Redis (L2) cho chi tiết tài liệu.',
        ]),
      ],
      summary: [
        'Bạn đã có ứng dụng Spring Boot 4 với dữ liệu thật: schema có phiên bản, quan hệ đúng, hiệu năng được canh bằng test, đồng thời được bảo vệ bằng ràng buộc DB.',
        'Bộ test Testcontainers là tài sản: nó sẽ bảo vệ bạn khi nâng cấp Boot/Hibernate/PostgreSQL.',
        'Giai đoạn 6 sẽ thêm bảo mật (Spring Security, JWT, OAuth2) lên chính API này.',
      ],
      exercises: [],
      quiz: [],
    },

  });
})();
