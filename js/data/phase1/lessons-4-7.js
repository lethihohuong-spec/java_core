(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 4 ───────────────────────── */
    4: {
      time: '60 phút', level: 'Cơ bản',
      goals: [
        'Hiểu một chương trình Java được biên dịch và chạy như thế nào (JDK, JVM, bytecode)',
        'Viết chương trình theo hai kiểu: class truyền thống và compact source file của Java 25',
        'Phân biệt 8 kiểu nguyên thủy với kiểu tham chiếu, biết giá trị mặc định và phạm vi',
        'Dùng var, literal, ép kiểu đúng cách và tránh các bẫy tràn số, chia nguyên, sai số dấu phẩy động',
        'Nhập dữ liệu từ bàn phím và in có định dạng',
      ],
      blocks: [
        h('1. Chương trình Java đầu tiên'),
        p('Java 25 cho phép viết chương trình theo <strong>hai kiểu</strong>. Kiểu mới (compact source file, <code>JEP 512</code> đã chính thức trong Java 25) rất hợp để học và viết script nhỏ vì bạn không cần khai báo class, <code>static</code> hay <code>String[] args</code>.'),
        code(J`
void main() {
    IO.println("Xin chào, Java 25!");
}
`, { title: 'Hello.java — compact source file', out: 'Xin chào, Java 25!' }),
        p('Chạy trực tiếp một file nguồn (không cần biên dịch riêng):'),
        code(`java Hello.java`, { lang: 'bash', title: 'Terminal' }),
        p('Kiểu truyền thống — đây là kiểu bạn sẽ thấy trong mọi dự án Spring Boot:'),
        code(J`
public class Hello {
    public static void main(String[] args) {
        System.out.println("Xin chào, Java 25!");
    }
}
`, { title: 'Hello.java — class đầy đủ' }),
        note('Compact source file phù hợp cho học tập và script. Dự án thật (kể cả Spring Boot) vẫn dùng class đầy đủ, nên ta sẽ dùng cả hai kiểu trong khoá học.'),

        h('2. Từ mã nguồn đến chương trình chạy'),
        code(J`
javac Hello.java      # biên dịch → tạo Hello.class (bytecode)
java Hello            # JVM nạp Hello.class và thực thi
`, { lang: 'bash', title: 'Biên dịch rồi chạy' }),
        p('Bytecode không phụ thuộc hệ điều hành: cùng một file <code>.class</code> chạy được trên Windows, Linux, macOS miễn là có JVM. Đó là ý nghĩa của "write once, run anywhere".'),
        table(['Thuật ngữ', 'Là gì'], [
          ['<strong>JVM</strong>', 'Máy ảo thực thi bytecode, quản lý bộ nhớ và dọn rác (GC).'],
          ['<strong>JRE</strong>', 'JVM + thư viện chuẩn. Từ Java 11 không còn phát hành riêng.'],
          ['<strong>JDK</strong>', 'JRE + công cụ phát triển (<code>javac</code>, <code>jar</code>, <code>jshell</code>, <code>jlink</code>…). Đây là thứ bạn cài.'],
        ]),
        tip('Gõ <code>jshell</code> trong terminal để có một "máy tính Java" tương tác: thử nhanh từng dòng code mà không cần tạo file.'),

        h('3. Biến và 8 kiểu nguyên thủy'),
        p('Java là ngôn ngữ <strong>định kiểu tĩnh</strong>: mỗi biến có kiểu cố định tại thời điểm biên dịch. Có 8 kiểu nguyên thủy, lưu giá trị trực tiếp (không phải object):'),
        table(['Kiểu', 'Kích thước', 'Phạm vi / độ chính xác', 'Mặc định (field)'], [
          ['<code>byte</code>', '8 bit', '−128 … 127', '0'],
          ['<code>short</code>', '16 bit', '−32.768 … 32.767', '0'],
          ['<code>int</code>', '32 bit', '≈ ±2,1 tỷ', '0'],
          ['<code>long</code>', '64 bit', '≈ ±9,2 × 10¹⁸', '0L'],
          ['<code>float</code>', '32 bit', '~7 chữ số thập phân', '0.0f'],
          ['<code>double</code>', '64 bit', '~15–16 chữ số thập phân', '0.0'],
          ['<code>char</code>', '16 bit', 'Một đơn vị UTF-16 (0 … 65535)', "'\\u0000'"],
          ['<code>boolean</code>', '—', '<code>true</code> hoặc <code>false</code>', 'false'],
        ]),
        warn('Giá trị mặc định chỉ áp dụng cho <em>field</em> của class. <strong>Biến cục bộ</strong> (khai báo trong method) bắt buộc phải gán giá trị trước khi dùng, nếu không sẽ lỗi biên dịch.'),
        code(J`
int population = 1_400_000_000;   // dấu _ giúp số dễ đọc
long bigNumber = 9_000_000_000L;  // hậu tố L bắt buộc khi vượt phạm vi int
double price = 19.99;
float rate = 0.5f;                // hậu tố f bắt buộc cho float
char letter = 'A';
boolean active = true;
int hex = 0xFF;                   // 255
int bin = 0b1010;                 // 10
`, { title: 'Literal' }),
        p('<strong>Quy ước đặt tên:</strong> biến và method dùng <code>camelCase</code>, class dùng <code>PascalCase</code>, hằng số dùng <code>UPPER_SNAKE_CASE</code>.'),

        h('4. var — suy luận kiểu cục bộ'),
        code(J`
var name = "Spring";                     // String
var count = 10;                          // int
var list = new ArrayList<String>();      // ArrayList<String>
// var x;                                // LỖI: không có giá trị khởi tạo
// var y = null;                         // LỖI: không suy luận được kiểu
`),
        warn('<code>var</code> chỉ dùng cho <strong>biến cục bộ</strong>; không dùng cho field, tham số, kiểu trả về. Java vẫn là ngôn ngữ định kiểu tĩnh: <code>var</code> chỉ bớt phải gõ kiểu, không làm biến "động". Chỉ dùng khi kiểu đã hiển nhiên từ vế phải.'),

        h('5. Kiểu tham chiếu, wrapper và autoboxing'),
        p('Mọi thứ ngoài 8 kiểu nguyên thủy là <strong>kiểu tham chiếu</strong> (<code>String</code>, mảng, class bạn tự viết…). Biến tham chiếu giữ địa chỉ của object, và có thể là <code>null</code>.'),
        p('Mỗi kiểu nguyên thủy có một <strong>wrapper</strong> (<code>Integer</code>, <code>Long</code>, <code>Double</code>, <code>Boolean</code>, <code>Character</code>…). Cần dùng wrapper khi làm việc với generics: <code>List&lt;Integer&gt;</code>, không thể là <code>List&lt;int&gt;</code>. Java tự chuyển qua lại (autoboxing/unboxing).'),
        code(J`
Integer a = 127, b = 127;
Integer c = 1000, d = 1000;
System.out.println(a == b);        // true  (cache cho -128..127)
System.out.println(c == d);        // false (hai object khác nhau)
System.out.println(c.equals(d));   // true

Integer x = null;
int y = x;                         // NullPointerException khi unboxing
`, { title: 'Bẫy kinh điển của wrapper' }),
        warn('Với kiểu tham chiếu, <code>==</code> so sánh <em>địa chỉ</em>, không phải nội dung. Luôn dùng <code>equals()</code> để so sánh giá trị (kể cả <code>String</code>).'),

        h('6. Toán tử và ép kiểu'),
        table(['Nhóm', 'Toán tử'], [
          ['Số học', '<code>+ - * / %</code>, <code>++ --</code>'],
          ['Gán', '<code>= += -= *= /= %=</code>'],
          ['So sánh', '<code>== != &lt; &gt; &lt;= &gt;=</code>'],
          ['Logic', '<code>&amp;&amp; || !</code> (đoản mạch), <code>&amp; | ^</code> (không đoản mạch)'],
          ['Bit', '<code>&amp; | ^ ~ &lt;&lt; &gt;&gt; &gt;&gt;&gt;</code>'],
          ['Điều kiện', '<code>cond ? a : b</code>'],
        ]),
        code(J`
System.out.println(7 / 2);        // 3    (chia hai số nguyên → số nguyên)
System.out.println(7 / 2.0);      // 3.5
System.out.println(-7 % 3);       // -1   (dấu theo số bị chia)

int big = Integer.MAX_VALUE;
System.out.println(big + 1);      // -2147483648  (tràn số, KHÔNG báo lỗi!)
long total = (long) big + 1;      // ép kiểu trước khi cộng → 2147483648
// Math.addExact(big, 1);         // ném ArithmeticException khi tràn

double d = 9.99;
int i = (int) d;                  // 9 (cắt bỏ phần thập phân, không làm tròn)

System.out.println(0.1 + 0.2);    // 0.30000000000000004
`, { title: 'Những điều dễ sai' }),
        p('<strong>Widening</strong> (nhỏ → lớn, ví dụ <code>int → long</code>) tự động. <strong>Narrowing</strong> (lớn → nhỏ, ví dụ <code>double → int</code>) phải ép kiểu tường minh và có thể mất dữ liệu.'),
        tip('Không dùng <code>double</code>/<code>float</code> cho tiền tệ. Dùng <code>BigDecimal</code> hoặc lưu <code>long</code> theo đơn vị nhỏ nhất (đồng, cent).'),

        h('7. Nhập và xuất dữ liệu'),
        code(J`
import java.util.Scanner;

public class Greeting {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Tên bạn: ");
        String name = sc.nextLine();
        System.out.print("Tuổi: ");
        int age = Integer.parseInt(sc.nextLine().trim());
        System.out.printf("Xin chào %s! Năm sau bạn %d tuổi.%n", name, age + 1);
    }
}
`, { title: 'Greeting.java', out: 'Tên bạn: An\nTuổi: 20\nXin chào An! Năm sau bạn 21 tuổi.' }),
        p('Với compact source file có sẵn <code>IO.readln</code>:'),
        code(J`
void main() {
    String name = IO.readln("Tên bạn: ");
    IO.println("Xin chào " + name);
}
`),
        table(['Định dạng', 'Ý nghĩa', 'Ví dụ'], [
          ['<code>%s</code>', 'Chuỗi', '<code>"%s"</code> → <code>An</code>'],
          ['<code>%d</code>', 'Số nguyên', '<code>%5d</code> → <code>&nbsp;&nbsp;&nbsp;42</code>'],
          ['<code>%,d</code>', 'Số nguyên có phân cách nghìn', '<code>1,234,567</code>'],
          ['<code>%.2f</code>', 'Số thực, 2 chữ số thập phân', '<code>3.14</code>'],
          ['<code>%n</code>', 'Xuống dòng (đúng theo hệ điều hành)', ''],
        ]),
        warn('Bẫy phổ biến với <code>Scanner</code>: sau <code>nextInt()</code> dòng mới vẫn còn trong bộ đệm, nên <code>nextLine()</code> kế tiếp trả về chuỗi rỗng. Cách tránh: luôn đọc bằng <code>nextLine()</code> rồi tự <code>parse</code>, như ví dụ trên.'),
      ],
      summary: [
        'Java biên dịch ra bytecode, JVM thực thi; bạn cài JDK để có cả hai.',
        'Java 25 hỗ trợ compact source file: <code>void main()</code> + <code>IO.println</code>.',
        '8 kiểu nguyên thủy lưu giá trị; còn lại là kiểu tham chiếu (có thể null).',
        '<code>var</code> chỉ suy luận kiểu cho biến cục bộ.',
        'Cẩn thận: chia nguyên, tràn số, <code>double</code> không chính xác, <code>==</code> trên object.',
      ],
      exercises: [
        { title: 'Máy tính BMI', desc: 'Nhập cân nặng (kg) và chiều cao (m), tính BMI = cân nặng / chiều cao², in kết quả 1 chữ số thập phân và phân loại: dưới 18,5 gầy; 18,5–24,9 bình thường; từ 25 thừa cân.', hint: 'Dùng <code>double</code> và <code>printf("%.1f")</code>. Phân loại bằng chuỗi <code>if / else if</code>.' },
        { title: 'Đổi giây sang giờ:phút:giây', desc: 'Nhập số giây (ví dụ 3725) và in <code>01:02:05</code>.', hint: 'Dùng <code>/</code> và <code>%</code>: giờ = s / 3600; phút = (s % 3600) / 60; giây = s % 60. Định dạng <code>%02d</code>.' },
        { title: 'Quan sát tràn số', desc: 'In <code>Integer.MAX_VALUE + 1</code>. Sau đó dùng <code>Math.addExact</code> bọc trong <code>try/catch (ArithmeticException e)</code> để bắt lỗi. Giải thích vì sao hai kết quả khác nhau.', hint: 'Số nguyên 32 bit "quay vòng" khi vượt giới hạn. <code>addExact</code> kiểm tra và ném exception thay vì âm thầm quay vòng.' },
      ],
      quiz: [
        { q: 'Kết quả của <code>System.out.println(10 / 4);</code> là gì?', options: ['2.5', '2', '3', 'Lỗi biên dịch'], answer: 1, explain: 'Cả hai toán hạng đều là <code>int</code> nên đây là phép chia nguyên: 10 / 4 = 2 (phần dư bị bỏ).' },
        { q: 'Dòng nào biên dịch được?', options: ['<code>var x;</code>', '<code>var y = null;</code>', '<code>var z = 3.5;</code>', '<code>var[] a = {1, 2};</code>'], answer: 2, explain: '<code>var</code> cần giá trị khởi tạo có kiểu xác định. <code>3.5</code> suy ra <code>double</code>.' },
        { q: 'Đoạn <code>Integer c = 1000, d = 1000; System.out.println(c == d);</code> in ra gì?', options: ['true', 'false', 'Lỗi biên dịch', 'NullPointerException'], answer: 1, explain: 'Chỉ giá trị từ -128 đến 127 được cache. 1000 tạo hai object khác nhau, <code>==</code> so sánh địa chỉ nên ra false. Hãy dùng <code>equals()</code>.' },
        { q: '<code>int big = Integer.MAX_VALUE; System.out.println(big + 1);</code> in ra gì?', options: ['2147483648', '-2147483648', 'ArithmeticException', 'Lỗi biên dịch'], answer: 1, explain: 'Java không báo lỗi khi số nguyên tràn; giá trị quay vòng thành số âm nhỏ nhất. Dùng <code>Math.addExact</code> nếu muốn phát hiện.' },
      ],
    },

    /* ───────────────────────── BÀI 5 ───────────────────────── */
    5: {
      time: '60 phút', level: 'Cơ bản',
      goals: [
        'Rẽ nhánh bằng if/else và toán tử ba ngôi',
        'Dùng switch expression (mũi tên, nhiều nhãn, yield) thay cho switch cũ',
        'Viết chuỗi nhiều dòng với text block',
        'Chọn đúng loại vòng lặp: for, for-each, while, do-while',
        'Điều khiển vòng lặp bằng break, continue và nhãn',
      ],
      blocks: [
        h('1. if / else và toán tử ba ngôi'),
        code(J`
int score = 85;
if (score >= 90) {
    System.out.println("A");
} else if (score >= 80) {
    System.out.println("B");
} else {
    System.out.println("C hoặc thấp hơn");
}

String result = score >= 50 ? "Đạt" : "Không đạt";
`, { out: 'B' }),
        warn('Luôn dùng dấu <code>{ }</code> kể cả khi chỉ có một câu lệnh. Thiếu ngoặc là nguồn gốc của nhiều lỗi "dangling else". Đừng nhầm <code>=</code> (gán) với <code>==</code> (so sánh).'),

        h('2. switch expression'),
        p('<code>switch</code> kiểu cũ dễ lỗi vì phải nhớ <code>break</code>; quên là chạy "xuyên" sang case kế tiếp (fall-through). Từ Java 14, <strong>switch expression</strong> với mũi tên <code>-></code> không bị fall-through và trả về giá trị.'),
        code(J`
// Kiểu cũ: dễ quên break
String name;
switch (day) {
    case 1: name = "Thứ Hai"; break;
    case 2: name = "Thứ Ba";  break;
    default: name = "Khác";
}
`, { title: 'Cũ' }),
        code(J`
String type = switch (day) {
    case 1, 2, 3, 4, 5 -> "Ngày làm việc";
    case 6, 7          -> "Cuối tuần";
    default -> throw new IllegalArgumentException("Ngày không hợp lệ: " + day);
};
`, { title: 'Mới' }),
        p('Khi một nhánh cần nhiều câu lệnh, dùng khối <code>{ }</code> và <code>yield</code> để trả giá trị:'),
        code(J`
int length = switch (month) {
    case 2 -> {
        boolean leap = (year % 4 == 0 && year % 100 != 0) || year % 400 == 0;
        yield leap ? 29 : 28;
    }
    case 4, 6, 9, 11 -> 30;
    default -> 31;
};
`),
        note('Switch expression bắt buộc <strong>đầy đủ</strong> (exhaustive): phải bao phủ mọi trường hợp. Với <code>enum</code> hoặc <code>sealed</code> (bài 9) bạn có thể bỏ <code>default</code> nếu đã liệt kê hết; thêm hằng số mới sau này, trình biên dịch sẽ báo lỗi để nhắc bạn xử lý.'),

        h('3. Text block'),
        p('Chuỗi nhiều dòng với <code>"""</code>. Rất hữu ích cho JSON, SQL, HTML trong code và test.'),
        code(J`
String json = """
        {
          "name": "Spring",
          "version": "4.2"
        }
        """;

String sql = """
        SELECT id, name
        FROM users
        WHERE active = true
        """;

String greeting = "Xin chào %s, bạn có %d tin nhắn".formatted("An", 3);
`),
        tip('Lề thụt đầu dòng được tính theo vị trí của dấu <code>"""</code> đóng hoặc dòng thụt ít nhất, nên code đẹp mà chuỗi vẫn gọn.'),

        h('4. Các vòng lặp'),
        code(J`
// for: biết trước số lần lặp
for (int i = 0; i < 5; i++) {
    System.out.print(i + " ");        // 0 1 2 3 4
}

// for-each: duyệt mảng / collection
int[] nums = {10, 20, 30};
for (int n : nums) {
    System.out.println(n);
}

// while: kiểm tra điều kiện trước
int n = 5;
while (n > 0) {
    n /= 2;                           // 2, 1, 0
}

// do-while: chạy ít nhất một lần
String input;
do {
    input = IO.readln("Nhập 'q' để thoát: ");
} while (!input.equals("q"));
`),
        table(['Vòng lặp', 'Dùng khi'], [
          ['<code>for</code>', 'Biết trước số lần lặp hoặc cần chỉ số'],
          ['for-each', 'Duyệt từng phần tử, không cần chỉ số (ưu tiên số 1)'],
          ['<code>while</code>', 'Lặp theo điều kiện, có thể 0 lần'],
          ['<code>do-while</code>', 'Cần chạy ít nhất 1 lần (menu, nhập liệu)'],
        ]),

        h('5. break, continue và nhãn'),
        code(J`
outer:
for (int i = 1; i <= 3; i++) {
    for (int j = 1; j <= 3; j++) {
        if (j == 2) continue;        // bỏ qua lượt j = 2
        if (i == 2) break outer;     // thoát cả hai vòng
        System.out.println(i + "," + j);
    }
}
`, { out: '1,1\n1,3' }),
        warn('Ba lỗi hay gặp: (1) vòng lặp vô hạn do quên cập nhật biến điều kiện; (2) lệch một đơn vị (<code>&lt;</code> thay vì <code>&lt;=</code>); (3) dùng <code>float</code>/<code>double</code> làm biến đếm vì sai số cộng dồn.'),
      ],
      summary: [
        'Ưu tiên switch expression với <code>-></code>; dùng <code>yield</code> khi nhánh có nhiều câu lệnh.',
        'Text block <code>"""</code> cho chuỗi nhiều dòng.',
        'for-each cho duyệt phần tử, for cho khi cần chỉ số.',
        '<code>break</code>/<code>continue</code> có thể kèm nhãn để thoát vòng lặp lồng.',
      ],
      exercises: [
        { title: 'FizzBuzz', desc: 'In các số từ 1 đến 100. Bội của 3 in "Fizz", bội của 5 in "Buzz", bội của cả hai in "FizzBuzz".', hint: 'Kiểm tra bội của 15 trước. Hoặc dùng <code>switch</code> trên <code>(i % 3 == 0 ? 1 : 0) + (i % 5 == 0 ? 2 : 0)</code>.' },
        { title: 'Bảng cửu chương', desc: 'In bảng cửu chương từ 2 đến 9, căn cột thẳng hàng bằng <code>printf</code>.', hint: 'Hai vòng <code>for</code> lồng nhau; <code>%2d x %d = %2d</code>.' },
        { title: 'Đoán số', desc: 'Máy chọn ngẫu nhiên số từ 1 đến 100. Người chơi đoán, máy báo "cao hơn" / "thấp hơn" cho đến khi đúng; in số lần đoán.', hint: '<code>new java.util.Random().nextInt(1, 101)</code>. Dùng <code>do-while</code>.' },
        { title: 'Số nguyên tố', desc: 'In tất cả số nguyên tố nhỏ hơn hoặc bằng N (nhập từ bàn phím). Tối ưu: chỉ thử chia đến √n.', hint: 'Viết method <code>isPrime(int n)</code>; dùng <code>break</code> hoặc <code>return</code> sớm khi tìm thấy ước.' },
      ],
      quiz: [
        { q: 'Điểm khác biệt chính giữa <code>case 1 -></code> và <code>case 1:</code> trong switch?', options: ['Không có khác biệt', 'Mũi tên không bị fall-through và có thể trả về giá trị', 'Mũi tên chỉ dùng được với String', 'Mũi tên nhanh hơn rất nhiều'], answer: 1, explain: 'Dạng mũi tên chỉ chạy đúng nhánh khớp, không cần <code>break</code>, và switch dùng được như một biểu thức.' },
        { q: 'Từ khoá nào dùng để trả giá trị từ một khối <code>{ }</code> trong switch expression?', options: ['return', 'break', 'yield', 'out'], answer: 2, explain: '<code>yield</code> trả giá trị cho switch expression. <code>return</code> sẽ thoát cả method.' },
        { q: 'Đoạn code in bao nhiêu dòng? <code>outer: for(i=1..3) for(j=1..3){ if(j==2) continue; if(i==2) break outer; print }</code>', options: ['2', '3', '6', '9'], answer: 0, explain: 'i=1 in (1,1) và (1,3); sang i=2 thì <code>break outer</code> dừng tất cả. Tổng 2 dòng.' },
      ],
    },

    /* ───────────────────────── BÀI 6 ───────────────────────── */
    6: {
      time: '75 phút', level: 'Cơ bản',
      goals: [
        'Khai báo, duyệt, sắp xếp mảng một chiều và nhiều chiều',
        'Hiểu String là bất biến và cơ chế string pool',
        'Dùng thành thạo các method thường dùng của String',
        'Biết khi nào cần StringBuilder',
      ],
      blocks: [
        h('1. Mảng'),
        p('Mảng có <strong>kích thước cố định</strong>, các phần tử cùng kiểu và truy cập theo chỉ số bắt đầu từ 0.'),
        code(J`
int[] scores = new int[5];              // [0, 0, 0, 0, 0]
int[] primes = {2, 3, 5, 7, 11};
System.out.println(primes.length);      // 5  (field, không có dấu ngoặc)
primes[0] = 1;
// primes[5] = 0;   → ArrayIndexOutOfBoundsException

int[][] grid = new int[3][4];           // 3 hàng, 4 cột
int[][] tri = { {1}, {1, 1}, {1, 2, 1} };   // mảng "răng cưa"
`),
        p('Lớp tiện ích <code>java.util.Arrays</code>:'),
        code(J`
import java.util.Arrays;

int[] a = {5, 3, 9, 1};
Arrays.sort(a);                              // [1, 3, 5, 9]
System.out.println(Arrays.toString(a));      // [1, 3, 5, 9]
int idx = Arrays.binarySearch(a, 5);         // 2  (mảng phải đã sắp xếp)
int[] bigger = Arrays.copyOf(a, 6);          // [1, 3, 5, 9, 0, 0]
int[] part = Arrays.copyOfRange(a, 1, 3);    // [3, 5]
Arrays.fill(bigger, -1);
System.out.println(Arrays.equals(a, part));  // false
System.out.println(Arrays.deepToString(new int[][]{{1, 2}, {3}}));  // [[1, 2], [3]]
`),
        warn('<code>System.out.println(array)</code> in ra địa chỉ kiểu <code>[I@6d06d69c</code>, không phải nội dung. Dùng <code>Arrays.toString()</code>. Tương tự, <code>array1 == array2</code> và <code>array1.equals(array2)</code> đều so sánh địa chỉ; hãy dùng <code>Arrays.equals()</code>.'),

        h('2. String — bất biến'),
        p('<code>String</code> là <strong>immutable</strong>: mọi method "sửa" thực ra trả về một String mới. Các literal giống nhau dùng chung một object trong <em>string pool</em>.'),
        code(J`
String s1 = "java";
String s2 = "java";
String s3 = new String("java");

System.out.println(s1 == s2);            // true  (cùng object trong pool)
System.out.println(s1 == s3);            // false (new tạo object mới)
System.out.println(s1.equals(s3));       // true  (so sánh nội dung)
System.out.println(s1 == s3.intern());   // true

String upper = s1.toUpperCase();         // s1 vẫn là "java"
`),
        tip('Luôn dùng <code>equals()</code>, hoặc <code>equalsIgnoreCase()</code>, để so sánh chuỗi. Viết <code>"abc".equals(input)</code> để tránh NullPointerException khi <code>input</code> là null.'),

        h('3. Các method thường dùng của String'),
        table(['Method', 'Ý nghĩa', 'Ví dụ'], [
          ['<code>length()</code>, <code>charAt(i)</code>', 'Độ dài, ký tự tại vị trí', '<code>"java".charAt(1)</code> → <code>\'a\'</code>'],
          ['<code>substring(a, b)</code>', 'Cắt chuỗi [a, b)', '<code>"hello".substring(1, 3)</code> → <code>"el"</code>'],
          ['<code>indexOf</code>, <code>contains</code>', 'Tìm kiếm', '<code>"hello".indexOf("l")</code> → <code>2</code>'],
          ['<code>startsWith</code>, <code>endsWith</code>', 'Tiền tố / hậu tố', ''],
          ['<code>strip()</code>, <code>isBlank()</code>', 'Cắt khoảng trắng (hiểu Unicode), kiểm tra rỗng/toàn trắng', '<code>"  ".isBlank()</code> → <code>true</code>'],
          ['<code>replace</code>, <code>split</code>', 'Thay thế, tách chuỗi', '<code>"a,b".split(",")</code>'],
          ['<code>repeat(n)</code>, <code>String.join</code>', 'Lặp, nối', '<code>"ab".repeat(3)</code> → <code>"ababab"</code>'],
          ['<code>formatted(...)</code>', 'Định dạng như printf', '<code>"%d%%".formatted(50)</code>'],
          ['<code>lines()</code>, <code>chars()</code>', 'Stream các dòng / ký tự', ''],
        ]),
        code(J`
String text = "  Spring Boot 4  ";
text.strip();                              // "Spring Boot 4"
text.isBlank();                            // false
"a,b,,c".split(",");                       // ["a", "b", "", "c"]
String.join("-", "2026", "12", "04");      // "2026-12-04"
"Xin chào %s, bạn %d tuổi".formatted("An", 20);
`),

        h('4. StringBuilder'),
        p('Nối chuỗi bằng <code>+</code> trong vòng lặp tạo ra rất nhiều String tạm, độ phức tạp O(n²). Dùng <code>StringBuilder</code> (có thể sửa tại chỗ).'),
        code(J`
var sb = new StringBuilder();
for (int i = 1; i <= 5; i++) {
    sb.append(i);
    if (i < 5) sb.append(",");
}
sb.insert(0, "[").append("]");
System.out.println(sb);             // [1,2,3,4,5]
System.out.println(sb.reverse());   // ]5,4,3,2,1[
sb.setLength(0);                    // làm rỗng để tái sử dụng
`),
        note('Với phép nối đơn giản ngoài vòng lặp, trình biên dịch tự tối ưu nên cứ dùng <code>+</code> hoặc <code>formatted()</code> cho dễ đọc. <code>StringBuffer</code> là bản đồng bộ cũ, hiếm khi cần.'),
      ],
      summary: [
        'Mảng có kích thước cố định; dùng <code>Arrays.toString/sort/equals</code>.',
        'String bất biến; so sánh bằng <code>equals</code>.',
        'Nối chuỗi trong vòng lặp thì dùng <code>StringBuilder</code>.',
      ],
      exercises: [
        { title: 'Palindrome', desc: 'Kiểm tra một chuỗi có là palindrome không, bỏ qua khoảng trắng và phân biệt hoa/thường. Ví dụ: "A man a plan a canal Panama".', hint: 'Dùng <code>replace(" ", "").toLowerCase()</code> rồi so với <code>new StringBuilder(s).reverse().toString()</code>.' },
        { title: 'Đếm từ', desc: 'Nhập một câu và in số từ, từ dài nhất. Xử lý nhiều khoảng trắng liên tiếp.', hint: '<code>strip().split("\\s+")</code>.' },
        { title: 'Mã hoá Caesar', desc: 'Dịch mỗi chữ cái trong chuỗi đi k vị trí (giữ nguyên ký tự khác); viết cả hàm giải mã.', hint: 'Ký tự là số: <code>(char) ((c - \'a\' + k) % 26 + \'a\')</code>.' },
        { title: 'Tần suất ký tự', desc: 'Đếm số lần mỗi chữ cái a–z xuất hiện trong một chuỗi bằng mảng <code>int[26]</code>, rồi in ra những chữ cái có xuất hiện.', hint: 'Chỉ số = <code>c - \'a\'</code>.' },
      ],
      quiz: [
        { q: 'Kết quả của <code>"java" == new String("java")</code>?', options: ['true', 'false', 'Lỗi biên dịch', 'Tuỳ JVM'], answer: 1, explain: '<code>new String</code> luôn tạo object mới, nên <code>==</code> (so sánh địa chỉ) cho false. Dùng <code>equals</code>.' },
        { q: 'Vì sao nên dùng <code>StringBuilder</code> khi nối chuỗi trong vòng lặp?', options: ['Vì String không nối được', 'Vì mỗi lần dùng + tạo String mới, tốn thời gian và bộ nhớ', 'Vì StringBuilder an toàn đa luồng', 'Vì + bị cấm trong vòng lặp'], answer: 1, explain: 'String bất biến: mỗi lần nối tạo một String mới và sao chép toàn bộ, tổng chi phí O(n²).' },
        { q: '<code>int[] a = {1,2,3}; System.out.println(a);</code> in ra gì?', options: ['[1, 2, 3]', '1 2 3', 'Một chuỗi như <code>[I@1b6d3586</code>', 'Lỗi biên dịch'], answer: 2, explain: 'Mảng không override <code>toString</code>. Dùng <code>Arrays.toString(a)</code>.' },
      ],
    },

    /* ───────────────────────── BÀI 7 ───────────────────────── */
    7: {
      time: '90 phút', level: 'Cơ bản',
      goals: [
        'Viết class với field, constructor, method; tạo và sử dụng object',
        'Dùng kế thừa (extends, super) và ghi đè method đúng cách (@Override)',
        'Hiểu đa hình và vì sao "lập trình hướng interface" quan trọng với Spring',
        'Phân biệt abstract class và interface; biết default/static/private method trong interface',
        'Dùng flexible constructor bodies của Java 25',
      ],
      blocks: [
        h('1. Class và object'),
        p('Class là bản thiết kế; object là một thể hiện (instance) cụ thể được tạo bằng <code>new</code>.'),
        code(J`
public class BankAccount {
    private final String owner;     // final: gán một lần trong constructor
    private double balance;

    public BankAccount(String owner, double initial) {
        this.owner = owner;         // this: tham chiếu đến object hiện tại
        this.balance = initial;
    }

    public void deposit(double amount) {
        if (amount <= 0) throw new IllegalArgumentException("Số tiền phải > 0");
        balance += amount;
    }

    public double getBalance() { return balance; }
    public String getOwner()   { return owner; }
}

// Sử dụng
var acc = new BankAccount("An", 100);
acc.deposit(50);
System.out.println(acc.getBalance());   // 150.0
`, { title: 'BankAccount.java' }),
        table(['Phạm vi truy cập', 'Cùng class', 'Cùng package', 'Lớp con', 'Mọi nơi'], [
          ['<code>private</code>', '✓', '', '', ''],
          ['(mặc định)', '✓', '✓', '', ''],
          ['<code>protected</code>', '✓', '✓', '✓', ''],
          ['<code>public</code>', '✓', '✓', '✓', '✓'],
        ]),
        tip('Quy tắc mặc định: field luôn <code>private</code>, chỉ mở ra (public) khi thật cần. Đây là nền tảng của đóng gói (bài 8).'),

        h('2. Kế thừa'),
        code(J`
public class Animal {
    protected final String name;

    public Animal(String name) { this.name = name; }

    public String sound() { return "..."; }

    @Override
    public String toString() { return name + " kêu " + sound(); }
}

public class Dog extends Animal {
    public Dog(String name) { super(name); }       // gọi constructor lớp cha

    @Override
    public String sound() { return "Gâu gâu"; }
}

public class Cat extends Animal {
    public Cat(String name) { super(name); }

    @Override
    public String sound() { return "Meo meo"; }
}
`),
        note('Luôn đánh dấu <code>@Override</code>: nếu bạn gõ sai tên hoặc tham số, trình biên dịch báo lỗi ngay thay vì âm thầm tạo method mới.'),
        warn('Java chỉ cho phép kế thừa <strong>một</strong> class cha. Kế thừa tạo ràng buộc chặt giữa cha và con; nhiều trường hợp nên dùng <em>composition</em> (chứa object khác làm field) thay vì kế thừa.'),

        h('3. Đa hình (polymorphism)'),
        p('Một biến kiểu cha có thể trỏ đến object kiểu con; method nào chạy được quyết định lúc chạy (dynamic dispatch).'),
        code(J`
List<Animal> zoo = List.of(new Dog("Mực"), new Cat("Tam Thể"));
for (Animal a : zoo) {
    System.out.println(a);       // gọi sound() của lớp con tương ứng
}
`, { out: 'Mực kêu Gâu gâu\nTam Thể kêu Meo meo' }),
        p('Spring dựa rất nhiều vào đa hình: bạn khai báo phụ thuộc theo <em>interface</em> (<code>PaymentService</code>) và Spring tiêm vào implementation cụ thể (<code>StripePaymentService</code>, <code>MockPaymentService</code>…). Nhờ vậy dễ thay thế và dễ test.'),

        h('4. Abstract class và interface'),
        code(J`
public abstract class Shape {
    public abstract double area();               // lớp con bắt buộc cài đặt

    public String describe() {                   // method đã có sẵn thân
        return getClass().getSimpleName() + " có diện tích " + area();
    }
}

public interface Payable {
    double amount();

    default double withTax(double rate) {        // method mặc định
        return amount() * (1 + rate);
    }

    static Payable of(double v) {                // static method
        return () -> v;
    }
}
`),
        table(['', 'abstract class', 'interface'], [
          ['Kế thừa nhiều', 'Không (1 cha)', 'Có (implements nhiều interface)'],
          ['Field có trạng thái', 'Có', 'Chỉ hằng <code>static final</code>'],
          ['Constructor', 'Có', 'Không'],
          ['Dùng khi', 'Chia sẻ code và trạng thái giữa các lớp cùng họ', 'Định nghĩa "hợp đồng" hành vi'],
        ]),

        h('5. Java 25: flexible constructor bodies'),
        p('Trước Java 25, <code>super(...)</code> bắt buộc là câu lệnh đầu tiên nên muốn kiểm tra tham số phải viết method static phụ. Nay (<code>JEP 513</code>) bạn được chạy code <em>trước</em> <code>super(...)</code>/<code>this(...)</code>, miễn là không dùng <code>this</code> (không đọc field, không gọi method instance).'),
        code(J`
public class PositiveAmount extends Amount {
    public PositiveAmount(long value) {
        if (value <= 0) {                               // hợp lệ từ Java 25
            throw new IllegalArgumentException("value phải > 0");
        }
        super(value);
    }
}
`),
      ],
      summary: [
        'Field <code>private</code>, truy cập qua method; constructor khởi tạo trạng thái hợp lệ.',
        'Kế thừa dùng <code>extends</code> + <code>@Override</code>; ưu tiên composition khi có thể.',
        'Đa hình: viết code theo kiểu cha/interface, chạy theo kiểu thật.',
        'interface = hợp đồng; abstract class = hợp đồng + code/trạng thái chung.',
      ],
      exercises: [
        { title: 'Hệ thống hình học', desc: 'Tạo <code>abstract class Shape</code> với <code>area()</code> và <code>perimeter()</code>; lớp con <code>Circle</code>, <code>Rectangle</code>, <code>Triangle</code>. Đặt chúng vào một <code>List&lt;Shape&gt;</code>, in tổng diện tích và hình lớn nhất.', hint: 'Dùng <code>Math.PI</code>. Với tam giác dùng công thức Heron.' },
        { title: 'Tài khoản ngân hàng', desc: 'Từ <code>BankAccount</code>, tạo <code>SavingsAccount</code> (có lãi suất, không cho rút quá số dư) và <code>CheckingAccount</code> (cho thấu chi tới hạn mức). Override <code>withdraw</code>.', hint: 'Cho <code>withdraw</code> ném <code>IllegalStateException</code> khi vi phạm quy tắc.' },
        { title: 'Notifier', desc: 'Định nghĩa interface <code>Notifier { void send(String to, String msg); }</code> và 3 cài đặt: Email, SMS, Console. Viết class <code>AlertService</code> nhận <code>Notifier</code> qua constructor.', hint: 'Đây chính là hình dung đầu tiên về Dependency Injection mà Spring tự động làm hộ bạn.' },
      ],
      quiz: [
        { q: 'Vì sao nên thêm <code>@Override</code> khi ghi đè method?', options: ['Bắt buộc, nếu không sẽ lỗi', 'Để trình biên dịch kiểm tra method thực sự ghi đè method của lớp cha', 'Để chạy nhanh hơn', 'Để method thành public'], answer: 1, explain: '<code>@Override</code> giúp phát hiện lỗi gõ sai tên/tham số ngay khi biên dịch.' },
        { q: 'Với <code>Animal a = new Dog("Mực"); a.sound();</code> method của lớp nào chạy?', options: ['Animal', 'Dog', 'Tuỳ thứ tự khai báo', 'Lỗi biên dịch'], answer: 1, explain: 'Method được chọn theo kiểu thật của object lúc chạy (dynamic dispatch), đây là đa hình.' },
        { q: 'Điều nào đúng với interface?', options: ['Có thể kế thừa nhiều class', 'Một class có thể implements nhiều interface', 'Không bao giờ có thân method', 'Có constructor'], answer: 1, explain: 'Class chỉ extends một class nhưng implements được nhiều interface. Interface có thể có default/static method.' },
        { q: 'Từ Java 25, điều gì được phép trong constructor?', options: ['Bỏ qua super()', 'Chạy kiểm tra tham số trước super(...) miễn không dùng this', 'Gọi method instance trước super()', 'Gọi super() hai lần'], answer: 1, explain: 'Flexible constructor bodies (JEP 513) cho phép câu lệnh trước <code>super(...)</code>, nhưng không được truy cập <code>this</code>.' },
      ],
    },

  });
})();
