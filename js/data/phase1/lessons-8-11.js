(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 8 ───────────────────────── */
    8: {
      time: '75 phút', level: 'Cơ bản',
      goals: [
        'Áp dụng đóng gói và thiết kế class bất biến (immutable)',
        'Hiểu static và vì sao trạng thái static dễ gây lỗi',
        'Dùng final cho biến, method, class',
        'Viết enum có field và method; dùng EnumMap',
        'Phân biệt 4 loại nested class; viết equals/hashCode/toString',
      ],
      blocks: [
        h('1. Đóng gói và tính bất biến'),
        p('Đóng gói = giấu dữ liệu bên trong và chỉ cho phép thay đổi qua các method kiểm soát được. Cách mạnh nhất là làm class <strong>bất biến</strong>: object tạo xong thì không đổi, nên an toàn khi chia sẻ giữa các luồng và dễ suy luận.'),
        code(J`
public final class Order {
    private final String id;
    private final List<String> items;

    public Order(String id, List<String> items) {
        this.id = Objects.requireNonNull(id);
        this.items = List.copyOf(items);     // bản sao bất biến: người ngoài sửa list gốc cũng không ảnh hưởng
    }

    public String id() { return id; }
    public List<String> items() { return items; }   // an toàn: List.copyOf trả về list không sửa được
}
`),
        tip('Checklist class bất biến: class <code>final</code>, mọi field <code>private final</code>, không có setter, sao chép dữ liệu khả biến (list, mảng, Date) khi nhận vào và khi trả ra.'),

        h('2. static'),
        code(J`
public class Counter {
    private static int total = 0;          // thuộc về class, dùng chung mọi object
    private final int id;

    public Counter() { id = ++total; }

    public static int total() { return total; }   // gọi: Counter.total()
}

public class Tax {
    public static final double VAT = 0.1;         // hằng số: static final, UPPER_SNAKE_CASE
}
`),
        warn('Trạng thái <code>static</code> khả biến là "biến toàn cục trá hình": khó test, không an toàn đa luồng. Trong Spring, thay thế bằng bean singleton được quản lý và tiêm vào.'),

        h('3. final'),
        table(['Áp dụng cho', 'Ý nghĩa'], [
          ['Biến / field', 'Gán đúng một lần. Với object, chỉ tham chiếu cố định, nội dung object vẫn có thể thay đổi.'],
          ['Method', 'Lớp con không thể ghi đè.'],
          ['Class', 'Không thể kế thừa (ví dụ <code>String</code>).'],
        ]),

        h('4. enum'),
        p('Enum là một tập hằng cố định, nhưng thực chất là class: có field, constructor, method và có thể implement interface.'),
        code(J`
public enum OrderStatus {
    PENDING("Chờ xử lý"),
    PAID("Đã thanh toán"),
    SHIPPED("Đang giao"),
    DONE("Hoàn tất");

    private final String label;

    OrderStatus(String label) { this.label = label; }

    public String label() { return label; }

    public boolean canCancel() { return this == PENDING || this == PAID; }
}

OrderStatus s = OrderStatus.valueOf("PAID");     // từ chuỗi
for (OrderStatus x : OrderStatus.values()) {      // duyệt tất cả
    System.out.println(x + " → " + x.label());
}
s.name();       // "PAID"
s.ordinal();    // 1

Map<OrderStatus, Integer> countByStatus = new EnumMap<>(OrderStatus.class);  // nhanh, giữ thứ tự khai báo
`),
        warn('Khi lưu enum xuống database với JPA, dùng <code>@Enumerated(EnumType.STRING)</code>, không dùng <code>ORDINAL</code>: chèn thêm hằng ở giữa sẽ làm sai toàn bộ dữ liệu cũ.'),
        p('Mỗi hằng có thể có thân riêng (hành vi khác nhau):'),
        code(J`
public enum Op {
    ADD("+") { public int apply(int a, int b) { return a + b; } },
    MUL("*") { public int apply(int a, int b) { return a * b; } };

    private final String symbol;
    Op(String symbol) { this.symbol = symbol; }
    public String symbol() { return symbol; }
    public abstract int apply(int a, int b);
}
`),

        h('5. Nested class'),
        table(['Loại', 'Khai báo', 'Dùng khi'], [
          ['static nested', '<code>static class Builder</code> trong class khác', 'Gắn logic với class cha nhưng không cần instance cha (ví dụ Builder)'],
          ['inner (không static)', '<code>class Node</code> trong class khác', 'Cần truy cập trực tiếp field của instance cha'],
          ['local', 'Khai báo trong method', 'Dùng trong phạm vi rất hẹp'],
          ['anonymous', '<code>new Interface() { … }</code>', 'Triển khai nhanh một lần (đa phần đã được thay bằng lambda)'],
        ]),
        code(J`
public class Pizza {
    private final String size;
    private final List<String> toppings;

    private Pizza(Builder b) {
        this.size = b.size;
        this.toppings = List.copyOf(b.toppings);
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String size = "M";
        private final List<String> toppings = new ArrayList<>();

        public Builder size(String size) { this.size = size; return this; }
        public Builder topping(String t) { toppings.add(t); return this; }
        public Pizza build() { return new Pizza(this); }
    }
}

Pizza p = Pizza.builder().size("L").topping("phô mai").topping("nấm").build();
`, { title: 'Builder pattern' }),

        h('6. toString, equals, hashCode'),
        code(J`
public class Point {
    private final int x, y;
    public Point(int x, int y) { this.x = x; this.y = y; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Point p)) return false;   // pattern matching (bài 10)
        return x == p.x && y == p.y;
    }

    @Override
    public int hashCode() { return Objects.hash(x, y); }

    @Override
    public String toString() { return "Point(" + x + ", " + y + ")"; }
}
`),
        note('Hai object <code>equals</code> nhau <strong>bắt buộc</strong> phải có cùng <code>hashCode</code>. Vi phạm quy tắc này sẽ làm <code>HashSet</code>/<code>HashMap</code> hoạt động sai (bài 13). Đến bài 9, <code>record</code> sinh sẵn cả ba method này cho bạn.'),
      ],
      summary: [
        'Class bất biến: <code>final</code> + field <code>private final</code> + sao chép dữ liệu khả biến.',
        'Tránh trạng thái <code>static</code> khả biến.',
        'Enum là class đầy đủ; lưu DB bằng STRING.',
        'Override <code>equals</code> và <code>hashCode</code> luôn đi đôi với nhau.',
      ],
      exercises: [
        { title: 'Enum Temperature', desc: 'Tạo enum <code>TempUnit</code> (CELSIUS, FAHRENHEIT, KELVIN) với method <code>convert(double value, TempUnit to)</code>.', hint: 'Đổi về một đơn vị chuẩn (Celsius) rồi từ chuẩn sang đích. Có thể dùng <code>switch</code> trên enum.' },
        { title: 'Sách bất biến', desc: 'Viết class <code>Book</code> bất biến (title, authors là <code>List&lt;String&gt;</code>, năm). Chứng minh rằng sửa list truyền vào sau khi tạo không ảnh hưởng đến Book.', hint: '<code>List.copyOf</code> trong constructor; test bằng cách sửa list gốc.' },
        { title: 'Singleton bằng enum', desc: 'Viết một <code>Config</code> singleton bằng enum một phần tử, lưu và đọc cặp key-value.', hint: '<code>enum Config { INSTANCE; private final Map&lt;String,String&gt; map = new HashMap&lt;&gt;(); … }</code>' },
      ],
      quiz: [
        { q: 'Vì sao dùng <code>EnumType.STRING</code> thay vì <code>ORDINAL</code> khi lưu enum vào DB?', options: ['STRING nhanh hơn', 'ORDINAL phụ thuộc thứ tự khai báo, thêm hằng ở giữa sẽ làm sai dữ liệu cũ', 'ORDINAL không được JPA hỗ trợ', 'Không có lý do'], answer: 1, explain: 'ORDINAL lưu vị trí 0,1,2… nên đổi thứ tự/chèn thêm sẽ khiến dữ liệu cũ bị hiểu sai.' },
        { q: 'Khai báo <code>final List&lt;String&gt; l = new ArrayList&lt;&gt;();</code> thì điều gì đúng?', options: ['Không thể thêm phần tử', 'Không thể gán <code>l</code> sang list khác nhưng vẫn thêm phần tử được', 'List trở thành bất biến', 'Lỗi biên dịch'], answer: 1, explain: '<code>final</code> chỉ cố định tham chiếu; nội dung object vẫn thay đổi được.' },
        { q: 'Quy tắc nào đúng về equals và hashCode?', options: ['Hai object equals thì hashCode có thể khác', 'Hai object equals thì hashCode phải bằng nhau', 'hashCode giống nhau thì chắc chắn equals', 'Không cần override cả hai'], answer: 1, explain: 'Hai object equals bắt buộc cùng hashCode. Ngược lại thì không cần (va chạm hash vẫn xảy ra).' },
      ],
    },

    /* ───────────────────────── BÀI 9 ───────────────────────── */
    9: {
      time: '75 phút', level: 'Trung cấp',
      goals: [
        'Dùng record để khai báo dữ liệu bất biến chỉ với một dòng',
        'Viết compact constructor để kiểm tra và chuẩn hoá dữ liệu',
        'Dùng sealed interface/class để giới hạn các lớp con',
        'Mô hình hoá bằng kiểu dữ liệu đại số (record + sealed) và dùng với switch đầy đủ',
        'Biết khi nào dùng record trong Spring',
      ],
      blocks: [
        h('1. Record'),
        p('<code>record</code> là class chuyên chứa dữ liệu. Khai báo các thành phần ở phần đầu, trình biên dịch sinh ra: field <code>private final</code>, constructor chuẩn, các accessor, <code>equals</code>, <code>hashCode</code>, <code>toString</code>.'),
        code(J`
public record Point(int x, int y) { }

var p = new Point(3, 4);
p.x();                          // accessor là x(), không phải getX()
p.equals(new Point(3, 4));      // true
System.out.println(p);          // Point[x=3, y=4]
`),
        h('2. Compact constructor — kiểm tra và chuẩn hoá'),
        code(J`
public record Email(String value) {
    public Email {                                   // không có danh sách tham số
        Objects.requireNonNull(value, "email không được null");
        value = value.strip().toLowerCase();         // chuẩn hoá trước khi gán vào field
        if (!value.contains("@")) {
            throw new IllegalArgumentException("Email không hợp lệ: " + value);
        }
    }
}

new Email("  An@Example.COM ");     // value = "an@example.com"
`),
        p('Record vẫn có thể có method, static factory, và implement interface:'),
        code(J`
public record Money(long amount, String currency) implements Comparable<Money> {

    public static Money vnd(long amount) { return new Money(amount, "VND"); }

    public Money plus(Money other) {
        if (!currency.equals(other.currency)) throw new IllegalArgumentException("Khác loại tiền tệ");
        return new Money(amount + other.amount, currency);
    }

    @Override
    public int compareTo(Money o) { return Long.compare(amount, o.amount); }
}
`),
        warn('Giới hạn của record: không extends được class khác (nhưng implements được interface), không thêm field instance ngoài các thành phần. Record chỉ bất biến <em>nông</em>: nếu thành phần là <code>List</code> thì list vẫn sửa được, nên hãy dùng <code>List.copyOf</code> trong compact constructor.'),
        tip('Trong Spring: record rất hợp làm <strong>DTO</strong> cho request/response, cho <code>@ConfigurationProperties</code>, và projection. Đừng dùng làm JPA <code>@Entity</code>, vì entity cần constructor không tham số và có thể thay đổi.'),

        h('3. Sealed — giới hạn các lớp con'),
        p('<code>sealed</code> cho phép bạn khai báo chính xác ai được implements/extends. Mỗi lớp con phải là <code>final</code>, <code>sealed</code> hoặc <code>non-sealed</code>.'),
        code(J`
public sealed interface Shape permits Circle, Rectangle, Triangle { }

public record Circle(double radius) implements Shape { }
public record Rectangle(double width, double height) implements Shape { }
public record Triangle(double base, double height) implements Shape { }
// record ngầm định là final nên thoả điều kiện
`),
        p('Điểm mạnh: trình biên dịch biết toàn bộ các kiểu con, nên <code>switch</code> không cần <code>default</code> và sẽ báo lỗi nếu bạn thêm kiểu mới mà quên xử lý:'),
        code(J`
double area = switch (shape) {
    case Circle c    -> Math.PI * c.radius() * c.radius();
    case Rectangle r -> r.width() * r.height();
    case Triangle t  -> 0.5 * t.base() * t.height();
};  // không cần default; thêm Square vào permits mà không sửa đoạn này → lỗi biên dịch
`),

        h('4. Kiểu dữ liệu đại số: Result'),
        p('Kết hợp record và sealed bạn mô tả được "hoặc là A, hoặc là B" rất gọn. Ví dụ kết quả của một phép toán có thể thành công hoặc thất bại, thay cho việc ném exception:'),
        code(J`
public sealed interface Result<T> {
    record Ok<T>(T value) implements Result<T> { }
    record Err<T>(String message) implements Result<T> { }
}

static Result<Integer> parse(String s) {
    try {
        return new Result.Ok<>(Integer.parseInt(s));
    } catch (NumberFormatException e) {
        return new Result.Err<>("Không phải số: " + s);
    }
}

String msg = switch (parse("42")) {
    case Result.Ok<Integer> ok   -> "Giá trị = " + ok.value();
    case Result.Err<Integer> err -> "Lỗi: " + err.message();
};
`),
      ],
      summary: [
        'Record = dữ liệu bất biến, có sẵn equals/hashCode/toString.',
        'Compact constructor để kiểm tra/chuẩn hoá.',
        'Sealed + record + switch = mô hình dữ liệu an toàn và đầy đủ.',
        'Dùng record cho DTO, không dùng cho JPA entity.',
      ],
      exercises: [
        { title: 'Record Money', desc: 'Hoàn thiện <code>Money</code>: cấm số âm, có <code>plus</code>, <code>minus</code>, <code>times(int)</code>, <code>format()</code> theo <code>%,d VND</code>.', hint: 'Kiểm tra trong compact constructor; để <code>minus</code> không trả về âm thì ném exception.' },
        { title: 'Sealed PaymentMethod', desc: 'Khai báo <code>sealed interface PaymentMethod</code> với <code>Card(String number)</code>, <code>Wallet(String provider)</code>, <code>Cash()</code>. Viết <code>fee(PaymentMethod, long amount)</code> bằng switch expression: thẻ 2%, ví 1%, tiền mặt 0.', hint: 'Không viết <code>default</code>; thử thêm một kiểu mới để xem lỗi biên dịch.' },
        { title: 'Result thực dụng', desc: 'Viết <code>Result&lt;T&gt;</code> thêm method <code>map</code> và <code>getOrElse</code>; dùng cho việc đọc cấu hình từ chuỗi "key=value".', hint: 'Đặt method trong interface như <code>default</code> và dùng <code>switch (this)</code>.' },
      ],
      quiz: [
        { q: 'Accessor của <code>record Point(int x, int y)</code> được gọi thế nào?', options: ['<code>p.getX()</code>', '<code>p.x()</code>', '<code>p.x</code> từ bên ngoài', '<code>p.get("x")</code>'], answer: 1, explain: 'Record sinh accessor có tên trùng thành phần: <code>x()</code>.' },
        { q: 'Điều nào KHÔNG đúng về record?', options: ['Có thể implements interface', 'Có thể extends một class khác', 'Có sẵn equals/hashCode', 'Các field là final'], answer: 1, explain: 'Record luôn ngầm extends <code>java.lang.Record</code>, nên không extends thêm được class khác.' },
        { q: 'Lợi ích lớn nhất của sealed interface khi kết hợp với switch?', options: ['Chạy nhanh hơn', 'Trình biên dịch kiểm tra được switch đã bao phủ đủ mọi kiểu con', 'Không cần viết record', 'Cho phép kế thừa nhiều class'], answer: 1, explain: 'Vì tập kiểu con đã biết trước, switch không cần default và bị báo lỗi nếu thiếu nhánh.' },
      ],
    },

    /* ───────────────────────── BÀI 10 ───────────────────────── */
    10: {
      time: '75 phút', level: 'Trung cấp',
      goals: [
        'Dùng instanceof pattern để bỏ ép kiểu thủ công',
        'Viết switch với type pattern, guard (when) và case null',
        'Phân rã record bằng record pattern, kể cả lồng nhau',
        'Dùng biến không tên _ cho giá trị không cần dùng',
      ],
      blocks: [
        h('1. instanceof pattern'),
        code(J`
// Cũ
if (obj instanceof String) {
    String s = (String) obj;
    System.out.println(s.length());
}

// Mới: kiểm tra và khai báo biến trong một bước
if (obj instanceof String s && s.length() > 3) {
    System.out.println(s.toUpperCase());
}

// Phạm vi của biến tuân theo luồng điều khiển
if (!(obj instanceof Integer n)) {
    return;
}
System.out.println(n + 1);       // n dùng được ở đây
`),

        h('2. switch với pattern'),
        code(J`
static String describe(Object o) {
    return switch (o) {
        case null                 -> "null";
        case Integer i when i > 100 -> "số lớn " + i;      // guard bằng when
        case Integer i            -> "số " + i;
        case String s             -> "chuỗi dài " + s.length();
        case int[] arr            -> "mảng int có " + arr.length + " phần tử";
        default                   -> "khác: " + o;
    };
}
`),
        warn('<strong>Thứ tự case quan trọng.</strong> Nhánh cụ thể phải đứng trước nhánh tổng quát. Nếu <code>case Integer i</code> đứng trước <code>case Integer i when i &gt; 100</code> thì nhánh sau không bao giờ được chạy, trình biên dịch báo lỗi "dominated".'),
        note('<code>switch</code> thông thường ném <code>NullPointerException</code> với giá trị null; thêm <code>case null</code> để xử lý tường minh.'),

        h('3. Record pattern — phân rã object'),
        p('Rất mạnh khi kết hợp với sealed. Ví dụ bộ tính biểu thức:'),
        code(J`
sealed interface Expr permits Num, Add, Mul, Neg { }
record Num(int value) implements Expr { }
record Add(Expr left, Expr right) implements Expr { }
record Mul(Expr left, Expr right) implements Expr { }
record Neg(Expr inner) implements Expr { }

static int eval(Expr e) {
    return switch (e) {
        case Num(int v)            -> v;
        case Add(Expr l, Expr r)   -> eval(l) + eval(r);
        case Mul(Expr l, Expr r)   -> eval(l) * eval(r);
        case Neg(Expr inner)       -> -eval(inner);
    };
}

// 2 + 3 * 4
eval(new Add(new Num(2), new Mul(new Num(3), new Num(4))));   // 14
`, { out: '14' }),
        p('Pattern có thể <strong>lồng nhau</strong>, cho phép "nhìn xuyên" cấu trúc:'),
        code(J`
static Expr simplify(Expr e) {
    return switch (e) {
        case Mul(Num(int a), Num(int b)) -> new Num(a * b);     // 3 * 4 → 12
        case Add(Num(int a), Num(int b)) -> new Num(a + b);
        case Mul(Num(var n), var other) when n == 1 -> other;   // 1 * x → x
        default -> e;
    };
}
`),

        h('4. Biến không tên _'),
        p('Khi bạn bắt buộc khai báo một biến nhưng không dùng nó, dùng <code>_</code>. Trình biên dịch hiểu và code gọn hơn.'),
        code(J`
if (e instanceof Add(Expr l, _)) {       // chỉ quan tâm vế trái
    System.out.println("vế trái: " + l);
}

try {
    Integer.parseInt(text);
} catch (NumberFormatException _) {      // không dùng biến exception
    System.out.println("không phải số");
}

int count = 0;
for (var _ : list) count++;              // chỉ đếm
`),
        note('Pattern matching cho kiểu nguyên thủy (<code>case int i</code> trên <code>Object</code> với giá trị nguyên thuỷ) ở Java 25 vẫn là tính năng <em>preview</em>, chưa dùng cho production.'),
      ],
      summary: [
        '<code>instanceof T t</code> thay cho "kiểm tra rồi ép kiểu".',
        'switch pattern: type pattern, <code>when</code> guard, <code>case null</code>; chú ý thứ tự.',
        'Record pattern phân rã và lồng nhau; kết hợp sealed cho code ngắn và an toàn.',
        '<code>_</code> cho biến không dùng.',
      ],
      exercises: [
        { title: 'Máy tính biểu thức + in đẹp', desc: 'Bổ sung <code>Sub</code> và <code>Div</code> vào <code>Expr</code>; viết thêm <code>String show(Expr)</code> in biểu thức có ngoặc, ví dụ <code>(2 + (3 * 4))</code>. Xử lý chia cho 0.', hint: 'Thêm vào <code>permits</code> và quan sát lỗi biên dịch ở các switch cũ: đó chính là sức mạnh của sealed.' },
        { title: 'Phí vận chuyển', desc: 'Với <code>sealed interface Parcel</code> gồm <code>Letter(int grams)</code>, <code>Box(int w, int h, int d, int kg)</code>, <code>Pallet(int kg)</code>, tính phí bằng switch với <code>when</code> cho các mức cân nặng.', hint: 'Dùng nhiều <code>case Box(var w, var h, var d, var kg) when kg &gt; 20 -&gt; …</code>.' },
        { title: 'Cây giá trị kiểu JSON', desc: 'Mô hình <code>JsonValue</code> (sealed): <code>JNull</code>, <code>JBool</code>, <code>JNum</code>, <code>JStr</code>, <code>JArray(List)</code>, <code>JObject(Map)</code>. Viết hàm <code>toJson</code> đệ quy.', hint: 'Dùng <code>Collectors.joining</code> cho mảng và đối tượng; nhớ escape dấu ngoặc kép trong chuỗi.' },
      ],
      quiz: [
        { q: 'Vì sao đoạn code dưới bị lỗi biên dịch? <code>case Integer i -> …; case Integer i when i &gt; 100 -> …;</code>', options: ['Không được dùng when', 'Nhánh sau bị nhánh trước "che" (dominated)', 'Thiếu default', 'Integer không dùng được với pattern'], answer: 1, explain: 'Mọi Integer đã khớp nhánh đầu nên nhánh có guard không bao giờ chạy tới; trình biên dịch từ chối.' },
        { q: 'Trong <code>if (!(obj instanceof Integer n)) return; System.out.println(n);</code>, biến <code>n</code> dùng được ở dòng println không?', options: ['Không, phạm vi chỉ trong if', 'Có, vì khi đến đó chắc chắn obj là Integer', 'Chỉ khi thêm else', 'Lỗi cú pháp'], answer: 1, explain: 'Phạm vi pattern variable theo luồng điều khiển: nếu không phải Integer thì đã return, nên sau đó <code>n</code> chắc chắn đã gán.' },
        { q: '<code>_</code> trong <code>catch (Exception _)</code> có nghĩa gì?', options: ['Bắt mọi lỗi và bỏ qua nội dung', 'Khai báo biến nhưng không dùng đến', 'Tên biến hợp lệ như mọi biến khác', 'Đánh dấu private'], answer: 1, explain: '<code>_</code> là biến không tên: bạn không thể đọc giá trị của nó, dùng để thể hiện ý định "không cần".' },
      ],
    },

    /* ───────────────────────── BÀI 11 ───────────────────────── */
    11: {
      time: '75 phút', level: 'Trung cấp',
      goals: [
        'Phân biệt checked và unchecked exception, error',
        'Dùng try/catch/finally, multi-catch, throw đúng cách',
        'Viết exception tuỳ chỉnh giữ nguyên nguyên nhân (cause)',
        'Quản lý tài nguyên an toàn bằng try-with-resources',
        'Nắm quy tắc xử lý lỗi sẽ dùng trong Spring (@ControllerAdvice, rollback)',
      ],
      blocks: [
        h('1. Hệ thống phân cấp'),
        code(J`
Throwable
├── Error                      (OutOfMemoryError, StackOverflowError: không nên bắt)
└── Exception
    ├── IOException, SQLException, …       ← CHECKED: bắt buộc try/catch hoặc throws
    └── RuntimeException                   ← UNCHECKED
        ├── IllegalArgumentException
        ├── IllegalStateException
        ├── NullPointerException
        └── IndexOutOfBoundsException, ArithmeticException, …
`, { lang: 'text' }),
        table(['Loại', 'Ý nghĩa', 'Ví dụ'], [
          ['Checked', 'Lỗi có thể lường trước từ môi trường bên ngoài; trình biên dịch ép bạn xử lý', 'Không có file, mạng đứt'],
          ['Unchecked', 'Lỗi lập trình hoặc vi phạm hợp đồng; không bắt buộc bắt', 'Tham số sai, null, vượt chỉ số'],
          ['Error', 'Sự cố nghiêm trọng của JVM', 'Hết bộ nhớ'],
        ]),

        h('2. try / catch / finally'),
        code(J`
try {
    int n = Integer.parseInt(input);
    System.out.println(100 / n);
} catch (NumberFormatException e) {
    System.out.println("Không phải số: " + input);
} catch (ArithmeticException | NullPointerException e) {     // multi-catch
    System.out.println("Lỗi tính toán: " + e.getMessage());
} finally {
    System.out.println("Luôn chạy (dọn dẹp)");
}
`),
        warn('Thứ tự <code>catch</code>: lớp con phải đứng trước lớp cha, nếu không sẽ lỗi biên dịch. Khối <code>finally</code> luôn chạy, kể cả khi có <code>return</code> hoặc exception; đừng <code>return</code> trong <code>finally</code>.'),

        h('3. Exception tuỳ chỉnh'),
        code(J`
public class InsufficientFundsException extends RuntimeException {
    private final long shortfall;

    public InsufficientFundsException(long shortfall) {
        super("Thiếu " + shortfall + " VND");
        this.shortfall = shortfall;
    }

    public long shortfall() { return shortfall; }
}

public void withdraw(long amount) {
    if (amount > balance) throw new InsufficientFundsException(amount - balance);
    balance -= amount;
}
`),
        p('Khi bọc exception, <strong>luôn truyền cause</strong> để không mất stack trace gốc:'),
        code(J`
try {
    repo.save(user);
} catch (SQLException e) {
    throw new UserSaveException("Không lưu được user " + user.id(), e);   // e là cause
}
`),

        h('4. try-with-resources'),
        p('Tài nguyên (file, kết nối, stream) phải được đóng. Mọi lớp <code>AutoCloseable</code> đặt trong ngoặc <code>try ( … )</code> sẽ được đóng tự động theo thứ tự ngược, ngay cả khi có lỗi.'),
        code(J`
try (var in = Files.newBufferedReader(Path.of("data.txt"))) {
    String line;
    while ((line = in.readLine()) != null) {
        System.out.println(line);
    }
} catch (IOException e) {
    throw new UncheckedIOException("Không đọc được data.txt", e);
}
`),
        code(J`
class Timer implements AutoCloseable {
    private final long start = System.nanoTime();
    private final String label;
    Timer(String label) { this.label = label; }

    @Override
    public void close() {
        System.out.printf("%s mất %d ms%n", label, (System.nanoTime() - start) / 1_000_000);
    }
}

try (var t = new Timer("xử lý")) {
    heavyWork();
}   // close() tự động được gọi
`, { title: 'Tự viết tài nguyên' }),

        h('5. Thực hành tốt'),
        table(['Nên', 'Không nên'], [
          ['Ném exception cụ thể kèm thông điệp rõ ràng', '<code>throw new Exception("lỗi")</code>'],
          ['Giữ nguyên cause khi bọc lỗi', 'Bắt rồi ném lại exception mới mất cause'],
          ['Kiểm tra tham số sớm: <code>Objects.requireNonNull</code>, <code>IllegalArgumentException</code>', '<code>catch (Exception e) {}</code> nuốt lỗi'],
          ['Chỉ bắt khi bạn xử lý được; để lỗi nổi lên tầng trên', 'Dùng exception để điều khiển luồng thông thường'],
          ['Log một lần ở nơi xử lý cuối cùng', 'Vừa log vừa ném lại ở mọi tầng'],
        ]),
        note('Liên hệ Spring: ở tầng web, bạn sẽ để exception nổi lên rồi xử lý tập trung bằng <code>@ControllerAdvice</code> trả <code>ProblemDetail</code> (bài 34). Lưu ý: <code>@Transactional</code> mặc định chỉ <strong>rollback</strong> với unchecked exception và <code>Error</code>; checked exception mặc định vẫn commit (bài 41).'),
      ],
      summary: [
        'Checked: phải xử lý; Unchecked: lỗi lập trình/hợp đồng.',
        'Dùng try-with-resources thay cho <code>finally { close(); }</code>.',
        'Giữ cause, không nuốt lỗi, bắt lỗi cụ thể.',
      ],
      exercises: [
        { title: 'Phân tích số an toàn', desc: 'Viết <code>Optional&lt;Integer&gt; tryParse(String)</code> và <code>int parseOrThrow(String)</code> ném exception tuỳ chỉnh <code>InvalidNumberException</code> kèm cause.', hint: 'Bắt <code>NumberFormatException</code> và truyền nó làm cause.' },
        { title: 'Rút tiền', desc: 'Hoàn thiện <code>BankAccount.withdraw</code> với <code>InsufficientFundsException</code>. Viết chương trình thử rút nhiều lần, bắt lỗi và in số tiền còn thiếu.', hint: 'Exception mang theo field <code>shortfall</code>.' },
        { title: 'Đọc file đếm dòng', desc: 'Đọc file văn bản, đếm số dòng trống và số dòng có chữ. Xử lý trường hợp file không tồn tại bằng thông báo thân thiện.', hint: 'try-with-resources với <code>Files.newBufferedReader</code>; bắt <code>NoSuchFileException</code>.' },
      ],
      quiz: [
        { q: 'Điều nào đúng về checked exception?', options: ['Trình biên dịch bắt buộc bắt hoặc khai báo throws', 'Chỉ xảy ra lúc chạy, không kiểm tra', 'Luôn là lỗi của JVM', 'Không thể tự định nghĩa'], answer: 0, explain: 'Checked exception (kế thừa Exception nhưng không phải RuntimeException) được trình biên dịch kiểm tra.' },
        { q: 'Vì sao nên truyền <code>cause</code> khi bọc exception?', options: ['Để chương trình chạy nhanh hơn', 'Để giữ lại stack trace và nguyên nhân gốc khi điều tra lỗi', 'Bắt buộc theo cú pháp', 'Để tránh finally'], answer: 1, explain: 'Không có cause, bạn mất thông tin về nơi lỗi thật sự xuất phát.' },
        { q: 'Với <code>try (var a = open1(); var b = open2()) {…}</code> thứ tự đóng là?', options: ['a rồi b', 'b rồi a', 'Không xác định', 'Không tự đóng'], answer: 1, explain: 'Tài nguyên đóng theo thứ tự ngược với thứ tự mở, giống như một stack.' },
        { q: 'Mặc định, <code>@Transactional</code> của Spring rollback với loại exception nào?', options: ['Mọi exception', 'RuntimeException và Error', 'Chỉ checked exception', 'Không rollback'], answer: 1, explain: 'Mặc định chỉ unchecked (RuntimeException) và Error mới gây rollback; có thể cấu hình qua <code>rollbackFor</code>.' },
      ],
    },

  });
})();
