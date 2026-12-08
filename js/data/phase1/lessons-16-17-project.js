(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 16 ───────────────────────── */
    16: {
      time: '90 phút', level: 'Trung cấp',
      goals: [
        'Đọc/ghi file bằng Path và Files (NIO.2)',
        'Duyệt thư mục, xử lý file lớn theo từng dòng',
        'Dùng đúng các kiểu của java.time: LocalDate, LocalDateTime, Instant, ZonedDateTime, Duration, Period',
        'Định dạng và phân tích ngày giờ; biết nguyên tắc lưu UTC, hiển thị theo múi giờ',
      ],
      blocks: [
        h('1. Path và Files'),
        p('Dùng <code>Path</code> và <code>Files</code> (gói <code>java.nio.file</code>) thay cho <code>java.io.File</code> cũ. Hầu hết method ném <code>IOException</code> (checked).'),
        code(J`
import java.nio.file.*;
import java.io.IOException;
import java.util.*;
import java.util.stream.*;

void main() throws IOException {
    Path file = Path.of("data", "notes.txt");
    Files.createDirectories(file.getParent());

    Files.writeString(file, "Dòng 1\nDòng 2\n");                  // UTF-8 mặc định (từ Java 18)
    Files.writeString(file, "Dòng 3\n", StandardOpenOption.APPEND);

    String all = Files.readString(file);
    List<String> lines = Files.readAllLines(file);                 // phù hợp file nhỏ

    // File lớn: đọc lười theo từng dòng; PHẢI đóng stream
    try (Stream<String> s = Files.lines(file)) {
        s.filter(l -> l.contains("2")).forEach(System.out::println);
    }

    System.out.println(Files.exists(file) + " " + Files.size(file) + " byte");
    Files.copy(file, Path.of("data", "backup.txt"), StandardCopyOption.REPLACE_EXISTING);
    Files.delete(Path.of("data", "backup.txt"));
}
`, { title: 'Files.java' }),
        code(J`
// Duyệt thư mục (đóng stream bằng try-with-resources)
try (Stream<Path> walk = Files.walk(Path.of("."), 2)) {
    walk.filter(Files::isRegularFile)
        .filter(f -> f.toString().endsWith(".java"))
        .forEach(System.out::println);
}

Path p = Path.of("/home/an/docs/../report.pdf").normalize();     // /home/an/report.pdf
p.getFileName();      // report.pdf
p.getParent();        // /home/an
Path.of("a").resolve("b").resolve("c.txt");                     // a/b/c.txt
`),
        tip('Cần đọc từng khối byte (ảnh, file nhị phân)? Dùng <code>Files.newInputStream</code>/<code>newOutputStream</code>. Cần đọc/ghi văn bản có kiểm soát? <code>Files.newBufferedReader</code>/<code>newBufferedWriter</code>. Luôn bọc trong try-with-resources.'),
        table(['Mục đích', 'API'], [
          ['File văn bản nhỏ', '<code>Files.readString / writeString</code>'],
          ['File văn bản lớn', '<code>Files.lines</code> hoặc <code>newBufferedReader</code>'],
          ['Nhị phân', '<code>Files.readAllBytes</code> (nhỏ) hoặc <code>newInputStream</code> (lớn)'],
          ['Thư mục', '<code>Files.list</code> (một cấp), <code>Files.walk</code> (đệ quy)'],
        ]),

        h('2. Ví dụ nhỏ: đọc CSV điểm'),
        code(J`
record Student(String name, double score) { }

static List<Student> load(Path csv) throws IOException {
    try (Stream<String> lines = Files.lines(csv)) {
        return lines.skip(1)                                  // bỏ dòng tiêu đề
                    .map(String::strip)
                    .filter(l -> !l.isEmpty())
                    .map(l -> l.split(","))
                    .map(c -> new Student(c[0].strip(), Double.parseDouble(c[1])))
                    .toList();
    }
}
`),

        h('3. java.time'),
        p('Quên <code>Date</code>, <code>Calendar</code>, <code>SimpleDateFormat</code>. Mọi kiểu trong <code>java.time</code> đều <strong>bất biến</strong> và an toàn đa luồng.'),
        table(['Kiểu', 'Biểu diễn', 'Dùng khi'], [
          ['<code>LocalDate</code>', 'Ngày, không giờ, không múi giờ', 'Ngày sinh, ngày hết hạn'],
          ['<code>LocalTime</code>', 'Giờ trong ngày', 'Giờ mở cửa'],
          ['<code>LocalDateTime</code>', 'Ngày + giờ, không múi giờ', 'Lịch hẹn theo giờ địa phương'],
          ['<code>ZonedDateTime</code>', 'Ngày giờ + múi giờ', 'Hiển thị cho người dùng, lịch họp quốc tế'],
          ['<code>Instant</code>', 'Một thời điểm trên trục thời gian (UTC)', 'Dấu thời gian lưu DB, log, sự kiện'],
          ['<code>Duration</code>', 'Khoảng thời gian (giờ, phút, giây)', 'Đo thời gian, timeout'],
          ['<code>Period</code>', 'Khoảng theo lịch (năm, tháng, ngày)', 'Tuổi, thời hạn hợp đồng'],
        ]),
        code(J`
LocalDate d = LocalDate.of(2026, 12, 4);
LocalDate nextMonth = d.plusMonths(1).withDayOfMonth(1);     // 2027-01-01
d.getDayOfWeek();                                            // FRIDAY
d.isLeapYear();                                              // false

LocalDateTime meeting = LocalDateTime.of(2026, 12, 4, 9, 30);
ZonedDateTime hcm = meeting.atZone(ZoneId.of("Asia/Ho_Chi_Minh"));
ZonedDateTime ny  = hcm.withZoneSameInstant(ZoneId.of("America/New_York"));   // cùng thời điểm, giờ NY

Instant now = Instant.now();
Duration took = Duration.between(start, now);
took.toMillis();

Period age = Period.between(LocalDate.of(2000, 5, 20), LocalDate.now());
long days = java.time.temporal.ChronoUnit.DAYS.between(LocalDate.now(), LocalDate.of(2027, 2, 6));
`),
        p('Định dạng và phân tích:'),
        code(J`
var fmt = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
String text = meeting.format(fmt);                                       // "04/12/2026 09:30"
LocalDate parsed = LocalDate.parse("04/12/2026", DateTimeFormatter.ofPattern("dd/MM/yyyy"));
Instant fromIso = Instant.parse("2026-12-04T02:30:00Z");                  // ISO-8601
`),
        warn('<code>yyyy</code> khác <code>YYYY</code>: <code>YYYY</code> là "năm theo tuần" và cho kết quả sai quanh ngày cuối năm. Luôn dùng <code>yyyy</code> (năm) và <code>MM</code> (tháng; <code>mm</code> là phút).'),

        h('4. Nguyên tắc vàng khi làm việc với thời gian'),
        ul([
          '<strong>Lưu</strong> thời điểm dưới dạng <code>Instant</code> (UTC) trong database; <strong>hiển thị</strong> bằng cách chuyển sang múi giờ của người dùng.',
          'Dùng <code>LocalDate</code> cho những thứ vốn không có giờ (ngày sinh); đừng gán nó một múi giờ giả.',
          'Đừng tự chia 24 giờ để tính "một ngày": giờ mùa hè làm ngày có thể là 23 hay 25 giờ. Dùng <code>Period</code>/<code>plusDays</code>.',
          'Inject <code>Clock</code> thay vì gọi <code>now()</code> trần để dễ viết test với thời gian cố định (<code>Clock.fixed(...)</code>).',
        ]),
      ],
      summary: [
        'NIO.2: <code>Path</code> + <code>Files</code>; file lớn dùng <code>Files.lines</code> trong try-with-resources.',
        'Chọn đúng kiểu thời gian: <code>Instant</code> để lưu, <code>ZonedDateTime</code> để hiển thị, <code>LocalDate</code> cho ngày thuần.',
        'Dùng <code>yyyy-MM-dd</code>, không phải <code>YYYY-mm-dd</code>.',
      ],
      exercises: [
        { title: 'Báo cáo điểm từ CSV', desc: 'Đọc file <code>scores.csv</code> (name,score), in điểm trung bình, cao nhất, thấp nhất, và ghi báo cáo ra <code>report.txt</code>.', hint: 'Dùng <code>load()</code> ở trên rồi <code>DoubleSummaryStatistics</code>.' },
        { title: 'Đếm ngày đến Tết', desc: 'In số ngày còn lại đến Tết Nguyên đán năm tới (nhập ngày dương lịch) và thứ trong tuần của ngày đó.', hint: '<code>ChronoUnit.DAYS.between</code>; <code>getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.of("vi"))</code>.' },
        { title: 'Đồng hồ thế giới', desc: 'Nhập một giờ họp ở TP.HCM, in ra giờ tương ứng ở London, New York, Tokyo.', hint: '<code>ZonedDateTime.withZoneSameInstant</code>.' },
        { title: 'Tìm file lớn', desc: 'Duyệt một thư mục (đệ quy) và in 10 file có dung lượng lớn nhất.', hint: '<code>Files.walk</code> + <code>sorted(Comparator.comparingLong(...).reversed())</code>; bắt <code>IOException</code> khi đọc size.' },
      ],
      quiz: [
        { q: 'Kiểu nào phù hợp nhất để lưu thời điểm tạo bản ghi trong database?', options: ['<code>LocalDateTime</code>', '<code>Instant</code>', '<code>String</code>', '<code>java.util.Date</code>'], answer: 1, explain: '<code>Instant</code> đại diện một thời điểm tuyệt đối (UTC), không mơ hồ về múi giờ.' },
        { q: 'Vì sao phải đặt <code>Files.lines()</code> trong try-with-resources?', options: ['Để chạy nhanh hơn', 'Vì stream giữ file đang mở và cần được đóng', 'Vì nó là static', 'Không cần'], answer: 1, explain: 'Stream được tạo bởi <code>Files.lines</code> giữ tài nguyên của hệ điều hành; không đóng sẽ rò rỉ.' },
        { q: 'Mẫu định dạng nào đúng cho "04/12/2026 09:30"?', options: ['<code>DD/mm/YYYY hh:MM</code>', '<code>dd/MM/yyyy HH:mm</code>', '<code>dd/mm/yy HH:MM</code>', '<code>MM/dd/yyyy hh:mm</code>'], answer: 1, explain: '<code>dd</code> ngày, <code>MM</code> tháng, <code>yyyy</code> năm, <code>HH</code> giờ 24h, <code>mm</code> phút.' },
      ],
    },

    /* ───────────────────────── BÀI 17 ───────────────────────── */
    17: {
      time: '60 phút', level: 'Trung cấp',
      goals: [
        'Tổ chức code bằng package, import, static import',
        'Hiểu mục đích của JPMS và đọc được file module-info.java',
        'Dùng module import declaration của Java 25 (import module)',
        'Biết classpath vs module path và vì sao Spring Boot thường chạy trên classpath',
        'Tổng kết các tính năng Java hiện đại đã học',
      ],
      blocks: [
        h('1. Package và import'),
        p('Package nhóm các class liên quan và tránh trùng tên. Quy ước: tên miền đảo ngược, chữ thường, ví dụ <code>com.example.library.model</code>. Cấu trúc thư mục phải khớp với package.'),
        code(J`
src/main/java/
└── com/example/library/
    ├── App.java                     package com.example.library;
    ├── model/Book.java              package com.example.library.model;
    └── service/LoanService.java     package com.example.library.service;
`, { lang: 'text' }),
        code(J`
package com.example.library.service;

import com.example.library.model.Book;
import java.util.List;
import static java.lang.Math.max;          // static import: dùng max(...) không cần Math.
import static java.util.stream.Collectors.toList;
`),
        note('Gói <code>java.lang</code> (String, Math, Integer…) được import tự động. Tránh <code>import java.util.*;</code> trong code dự án thật vì dễ nhập nhằng; IDE tự thêm import cụ thể giúp bạn.'),

        h('2. JPMS — Java Platform Module System'),
        p('Từ Java 9, JDK tự chia thành module (<code>java.base</code>, <code>java.sql</code>…). Bạn cũng có thể đóng gói ứng dụng thành module bằng file <code>module-info.java</code> ở gốc source, để <strong>khai báo rõ phụ thuộc</strong> và <strong>chỉ lộ ra những package muốn công khai</strong> (mạnh hơn <code>public</code>).'),
        code(J`
module com.example.app {
    requires java.sql;                              // phụ thuộc module khác
    requires transitive com.example.core;           // người dùng module này cũng thấy core
    exports com.example.app.api;                    // package công khai
    opens com.example.app.model to com.fasterxml.jackson.databind;   // cho phép reflection
}
`, { title: 'module-info.java' }),
        table(['Directive', 'Ý nghĩa'], [
          ['<code>requires</code>', 'Cần module khác để biên dịch và chạy'],
          ['<code>requires transitive</code>', 'Phụ thuộc "lan truyền" cho người dùng module'],
          ['<code>exports</code>', 'Cho phép code ngoài truy cập các public class trong package'],
          ['<code>opens</code>', 'Cho phép reflection vào package lúc chạy (thư viện như Jackson, Hibernate cần)'],
          ['<code>uses</code> / <code>provides ... with</code>', 'Cơ chế dịch vụ (ServiceLoader)'],
        ]),
        tip('Thực tế: hầu hết ứng dụng Spring Boot chạy trên <strong>classpath</strong> truyền thống và không viết <code>module-info.java</code>. Bạn vẫn cần hiểu JPMS để đọc thông báo lỗi như "module java.base does not open …" và để dùng <code>jlink</code> tạo runtime nhỏ gọn.'),

        h('3. Java 25: module import declarations'),
        p('<code>JEP 511</code> (chính thức ở Java 25) cho phép nhập <strong>toàn bộ</strong> các package được export của một module bằng một dòng:'),
        code(J`
import module java.base;      // List, Map, Stream, Path, LocalDate, Collectors…

public class Demo {
    public static void main(String[] args) {
        var m = new HashMap<String, List<Integer>>();
        m.computeIfAbsent("a", k -> new ArrayList<>()).add(1);
        System.out.println(LocalDate.now() + " " + m);
    }
}
`),
        p('Khi hai package cùng có một tên (ví dụ <code>java.util.Date</code> và <code>java.sql.Date</code>) bạn giải quyết nhập nhằng bằng một import đơn kiểu cụ thể:'),
        code(J`
import module java.base;
import module java.sql;
import java.util.Date;         // chọn rõ Date nào
`),
        note('Với compact source file (bài 4), Java 25 <strong>tự động</strong> <code>import module java.base</code>, vì vậy script nhỏ không cần import gì cho <code>List</code>, <code>Map</code>, <code>Path</code>… Trong dự án thật, vẫn nên import tường minh từng class để code dễ đọc và kiểm soát.'),

        h('4. Tổng kết các tính năng hiện đại đã học'),
        table(['Tính năng', 'Từ phiên bản', 'Bài'], [
          ['<code>var</code>', '10', '4'],
          ['Text block', '15', '5'],
          ['Switch expression', '14', '5'],
          ['Record', '16', '9'],
          ['Sealed class/interface', '17', '9'],
          ['Pattern matching (instanceof, switch, record pattern)', '16 – 21', '10'],
          ['Unnamed variables <code>_</code>', '22', '10'],
          ['SequencedCollection', '21', '13'],
          ['Stream Gatherers', '24', '15'],
          ['Compact source file + instance main + <code>IO</code>', '25', '4'],
          ['Flexible constructor bodies', '25', '7'],
          ['Module import declarations', '25', '17'],
        ]),
        note('Trong giai đoạn 2 bạn sẽ học thêm <strong>virtual threads</strong> (Java 21), <strong>Scoped Values</strong> (chính thức ở Java 25) và <strong>structured concurrency</strong> (vẫn là preview).'),
      ],
      summary: [
        'Package khớp thư mục; import cụ thể thay vì <code>*</code>.',
        'JPMS đóng gói và giấu package; Spring Boot thường dùng classpath.',
        'Java 25: <code>import module</code> và compact source file tự import <code>java.base</code>.',
      ],
      exercises: [
        { title: 'Tổ chức package', desc: 'Tạo project nhỏ với 3 package (<code>model</code>, <code>service</code>, <code>app</code>), biên dịch bằng <code>javac -d out</code> rồi chạy bằng <code>java -cp out</code>.', hint: '<code>javac -d out $(find src -name "*.java")</code> (trên PowerShell dùng <code>Get-ChildItem -Recurse *.java</code>).' },
        { title: 'Module hoá', desc: 'Biến project trên thành hai module: <code>lib</code> (exports <code>model</code>) và <code>app</code> (requires <code>lib</code>); thử truy cập package không export và đọc thông báo lỗi.', hint: '<code>javac -d out --module-source-path src $(find src -name "*.java")</code> rồi <code>java --module-path out -m app/com.example.app.Main</code>.' },
        { title: 'Giải quyết nhập nhằng', desc: 'Viết file dùng <code>import module java.base;</code> và <code>import module java.sql;</code> rồi tạo biến <code>Date</code>; trình biên dịch báo gì, và khắc phục thế nào?', hint: 'Thêm <code>import java.util.Date;</code> hoặc dùng tên đầy đủ.' },
      ],
      quiz: [
        { q: 'Directive nào cho phép thư viện (như Jackson) dùng reflection vào package của bạn?', options: ['<code>exports</code>', '<code>opens</code>', '<code>requires</code>', '<code>uses</code>'], answer: 1, explain: '<code>exports</code> cho phép truy cập public API lúc biên dịch/chạy; <code>opens</code> mở cho cả reflection sâu (kể cả private).' },
        { q: '<code>import module java.base;</code> làm gì?', options: ['Chỉ import class Object', 'Import mọi package được export bởi module java.base', 'Tải thư viện từ Maven', 'Tạo module mới'], answer: 1, explain: 'Một dòng giúp dùng trực tiếp List, Map, Stream, Path, LocalDate… mà không cần từng dòng import.' },
        { q: 'Ứng dụng Spring Boot thông thường chạy trên?', options: ['Module path, bắt buộc có module-info', 'Classpath, thường không cần module-info', 'Chỉ trên JRE cũ', 'Không thể chạy trên JDK mới'], answer: 1, explain: 'Spring Boot (fat jar) chạy trên classpath; JPMS là tuỳ chọn.' },
      ],
    },

    /* ─────────────────────── DỰ ÁN GIAI ĐOẠN 1 ─────────────────────── */
    p1: {
      time: '8–12 giờ', level: 'Tổng hợp',
      project: true,
      goals: [
        'Kết hợp OOP, record, sealed, pattern matching, collections, stream, exception, file I/O và java.time trong một ứng dụng thật',
        'Rèn thói quen thiết kế: tách lớp theo trách nhiệm, kiểm tra dữ liệu đầu vào, xử lý lỗi nhất quán',
        'Có một sản phẩm đầu tiên để đưa lên GitHub',
      ],
      blocks: [
        h('1. Đề bài'),
        p('Xây dựng ứng dụng dòng lệnh <strong>Quản lý thư viện</strong>. Thủ thư có thể thêm tài liệu, đăng ký hội viên, cho mượn/trả, xem báo cáo quá hạn; dữ liệu được lưu vào file để lần chạy sau vẫn còn.'),
        h3('Mô hình dữ liệu gợi ý'),
        code(J`
sealed interface LibraryItem permits Book, Magazine, Dvd {
    String id();
    String title();
    int loanDays();                      // số ngày được mượn
}

record Book(String id, String title, String author, int loanDays) implements LibraryItem { }
record Magazine(String id, String title, int issue, int loanDays) implements LibraryItem { }
record Dvd(String id, String title, int minutes, int loanDays) implements LibraryItem { }

record Member(String id, String name, Email email) { }
record Email(String value) {
    Email { /* kiểm tra và chuẩn hoá */ }
}

record Loan(String itemId, String memberId, LocalDate borrowedOn, LocalDate dueOn, LocalDate returnedOn) {
    boolean isOverdue(LocalDate today) { /* chưa trả và today sau dueOn */ return false; }
}
`),
        h3('Chức năng bắt buộc'),
        ol([
          'Thêm / xoá / liệt kê tài liệu (Book, Magazine, Dvd) và tìm theo từ khoá trong tiêu đề.',
          'Đăng ký hội viên, kiểm tra email hợp lệ (compact constructor), không cho trùng email.',
          'Cho mượn: tài liệu phải tồn tại và đang rảnh; mỗi hội viên mượn tối đa 3 tài liệu cùng lúc; tính hạn trả theo <code>loanDays</code>.',
          'Trả tài liệu: ghi ngày trả, tính tiền phạt (ví dụ 2.000đ/ngày quá hạn) bằng <code>ChronoUnit.DAYS</code>.',
          'Báo cáo: danh sách quá hạn, top 5 tài liệu được mượn nhiều nhất, số lượt mượn theo hội viên.',
          'Lưu/đọc dữ liệu từ file (CSV hoặc JSON tự viết) bằng <code>Files</code>; xử lý file hỏng một cách duyên dáng.',
        ]),
        h3('Yêu cầu kỹ thuật (để ép bạn dùng kiến thức đã học)'),
        ul([
          'Dùng <strong>record</strong> cho dữ liệu, <strong>sealed interface</strong> cho các loại tài liệu và <strong>switch pattern</strong> khi cần xử lý theo loại.',
          'Exception tuỳ chỉnh: <code>ItemNotFoundException</code>, <code>ItemUnavailableException</code>, <code>LoanLimitExceededException</code> (kế thừa một <code>LibraryException</code> chung).',
          'Dùng <strong>stream + Collectors</strong> cho báo cáo; <strong>Optional</strong> cho kết quả tìm kiếm.',
          'Tiện ích thời gian chỉ dùng <code>java.time</code>, nhận vào <code>Clock</code> để có thể test với ngày cố định.',
          'Không dùng biến <code>static</code> khả biến. Truyền phụ thuộc qua constructor (<code>LoanService(ItemRepository, MemberRepository, Clock)</code>).',
        ]),

        h('2. Kiến trúc đề xuất'),
        code(J`
library/
└── src/main/java/com/example/library/
    ├── App.java                    menu dòng lệnh (chỉ I/O với người dùng)
    ├── model/                      record, sealed interface
    ├── repository/                 interface + cài đặt in-memory + cài đặt file
    ├── service/                    LoanService, ReportService (logic nghiệp vụ)
    └── exception/                  LibraryException và các lớp con
`, { lang: 'text' }),
        note('Lưu ý tách ba lớp: <strong>UI</strong> (App) gọi <strong>Service</strong>, Service gọi <strong>Repository</strong>. Đây là khung tương tự ứng dụng Spring mà bạn sẽ viết ở giai đoạn 4: <code>Controller → Service → Repository</code>.'),

        h('3. Phiên làm việc mẫu'),
        code(J`
=== THƯ VIỆN ===
1. Thêm tài liệu   2. Đăng ký hội viên   3. Cho mượn
4. Trả tài liệu    5. Báo cáo           0. Thoát
> 3
Mã tài liệu: B001
Mã hội viên: M001
Đã cho mượn "Clean Code" đến 2026-12-25.

> 4
Mã tài liệu: B001
Trả muộn 3 ngày. Tiền phạt: 6.000đ.
`, { lang: 'text' }),

        h('4. Lộ trình thực hiện'),
        table(['Chặng', 'Việc cần làm', 'Thời gian gợi ý'], [
          ['1', 'Mô hình dữ liệu (record + sealed), repository in-memory, thêm/tìm tài liệu', '1,5 giờ'],
          ['2', 'Hội viên, LoanService: mượn/trả, các exception, quy tắc nghiệp vụ', '2 giờ'],
          ['3', 'Phạt và báo cáo bằng stream + java.time', '1,5 giờ'],
          ['4', 'Lưu/đọc file; menu dòng lệnh; xử lý nhập sai', '2 giờ'],
          ['5', 'Viết test bằng <code>main</code> hoặc JUnit (bài 28); dọn dẹp và viết README', '1–2 giờ'],
        ]),

        h('5. Tiêu chí tự đánh giá'),
        ul([
          'Chương trình chạy được từ dòng lệnh, không crash khi người dùng nhập sai.',
          'Không có <code>catch (Exception e) {}</code> nuốt lỗi; mọi exception đều có thông điệp rõ.',
          'Không có <code>if (x instanceof …)</code> kèm ép kiểu thủ công, đã dùng pattern matching.',
          'Báo cáo viết bằng stream, không có vòng lặp lồng nhau rối rắm.',
          'Có README nêu cách build và chạy; mã nguồn đã đặt trong Git với các commit có ý nghĩa.',
        ]),
        h3('Mở rộng (nếu còn sức)'),
        ul([
          'Đặt chỗ trước (hàng đợi <code>Deque</code>) khi tài liệu đang được mượn.',
          'Xuất báo cáo ra file Markdown/HTML bằng text block.',
          'Chạy việc kiểm tra quá hạn song song bằng virtual thread (sau bài 19).',
          'Chuyển sang Maven, thêm JUnit 5 để test <code>LoanService</code> với <code>Clock.fixed</code>.',
        ]),
      ],
      summary: [
        'Dự án là cách tốt nhất để củng cố giai đoạn 1: đừng bỏ qua.',
        'Hãy tự làm trước, sau đó mới so với lời giải của người khác.',
        'Khi hoàn thành, bạn đã sẵn sàng cho giai đoạn 2 và nhất là Spring ở giai đoạn 4.',
      ],
      exercises: [],
      quiz: [],
    },

  });
})();
