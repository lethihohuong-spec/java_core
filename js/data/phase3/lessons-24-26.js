(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 24 ───────────────────────── */
    24: {
      time: '100 phút', level: 'Trung cấp',
      goals: [
        'Đọc và viết pom.xml / build.gradle.kts cho dự án Java 25',
        'Hiểu vòng đời build của Maven và các phạm vi (scope) của dependency',
        'Quản lý phiên bản thống nhất bằng properties, dependencyManagement và BOM',
        'Tổ chức dự án nhiều module; dùng profile; chẩn đoán xung đột dependency',
        'So sánh Maven và Gradle để chọn công cụ phù hợp',
      ],
      blocks: [
        h('1. Build tool giải quyết vấn đề gì?'),
        p('Bạn không thể gõ <code>javac</code> bằng tay cho một dự án có 500 class và 40 thư viện bên ngoài. Build tool lo bốn việc: <strong>biên dịch</strong>, <strong>quản lý dependency</strong> (tải thư viện và các thư viện phụ thuộc của nó), <strong>chạy test</strong> và <strong>đóng gói</strong> (jar), theo cùng một cách trên máy bạn, máy đồng nghiệp và máy CI.'),
        table(['', 'Maven', 'Gradle'], [
          ['Cấu hình', 'XML khai báo (<code>pom.xml</code>)', 'Mã Kotlin/Groovy (<code>build.gradle.kts</code>)'],
          ['Triết lý', 'Quy ước chặt, ít tuỳ biến, dễ đọc', 'Linh hoạt, mạnh, cần kỷ luật'],
          ['Tốc độ build lớn', 'Chậm hơn, ít cache', 'Nhanh hơn: build tăng dần, build cache, daemon'],
          ['Hệ sinh thái Spring', 'Rất phổ biến, mặc định của Spring Initializr', 'Cũng được hỗ trợ đầy đủ'],
          ['Khi nào chọn', 'Đội cần quy ước thống nhất, dự án vừa', 'Monorepo lớn, build tuỳ biến nhiều, Android'],
        ]),
        note('Khoá học dùng <strong>Maven</strong> làm chính (gần như mọi tài liệu Spring Boot bắt đầu từ Maven) và có phần Gradle để bạn đọc hiểu khi gặp.'),

        h('2. Maven: pom.xml'),
        code(J`
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
  <modelVersion>4.0.0</modelVersion>

  <!-- Tọa độ duy nhất của artifact: groupId : artifactId : version -->
  <groupId>com.example</groupId>
  <artifactId>library</artifactId>
  <version>1.0.0-SNAPSHOT</version>
  <packaging>jar</packaging>

  <properties>
    <maven.compiler.release>25</maven.compiler.release>
    <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
    <junit.version>5.13.4</junit.version>
  </properties>

  <dependencies>
    <dependency>
      <groupId>org.junit.jupiter</groupId>
      <artifactId>junit-jupiter</artifactId>
      <version>§{junit.version}</version>
      <scope>test</scope>
    </dependency>
  </dependencies>
</project>
`, { lang: 'xml', title: 'pom.xml tối thiểu' }),
        p('Quy ước thư mục mặc định (<em>convention over configuration</em>):'),
        code(J`
library/
├── pom.xml
└── src/
    ├── main/java/…          mã nguồn
    ├── main/resources/…     file cấu hình, tài nguyên
    ├── test/java/…          mã test
    └── test/resources/…
`, { lang: 'text' }),
        warn('Số phiên bản trong khoá học chỉ để minh hoạ. Hãy tra phiên bản ổn định mới nhất trên <a href="https://central.sonatype.com/" target="_blank" rel="noopener noreferrer">Maven Central</a> khi tạo dự án thật.'),

        h('3. Vòng đời và lệnh thường dùng'),
        table(['Phase', 'Làm gì'], [
          ['<code>validate</code>', 'Kiểm tra cấu hình dự án'],
          ['<code>compile</code>', 'Biên dịch <code>src/main</code>'],
          ['<code>test</code>', 'Chạy unit test (plugin Surefire)'],
          ['<code>package</code>', 'Đóng gói thành jar'],
          ['<code>verify</code>', 'Chạy integration test, kiểm tra chất lượng (Failsafe)'],
          ['<code>install</code>', 'Cài artifact vào kho cục bộ <code>~/.m2</code>'],
          ['<code>deploy</code>', 'Đẩy lên kho chung (Nexus/Artifactory)'],
        ]),
        p('Chạy một phase sẽ chạy <strong>mọi phase trước nó</strong>. Ví dụ <code>mvn package</code> đã gồm compile và test.'),
        code(J`
./mvnw clean verify                  # dọn target/ rồi build + test + integration test
./mvnw test -Dtest=OrderServiceTest  # chạy một lớp test
./mvnw package -DskipTests           # đóng gói, bỏ qua test (chỉ khi thật cần)
./mvnw dependency:tree               # xem cây dependency
./mvnw -pl core -am test             # chỉ module core và các module nó phụ thuộc
./mvnw -P prod package               # bật profile "prod"
`, { lang: 'bash' }),
        tip('Luôn dùng <strong>Maven Wrapper</strong> (<code>./mvnw</code>, <code>mvnw.cmd</code>), file được commit cùng dự án và tự tải đúng phiên bản Maven. Nhờ vậy cả đội và CI dùng cùng phiên bản mà không phải cài đặt thủ công. Tạo bằng <code>mvn wrapper:wrapper</code>.'),

        h('4. Dependency: scope và quản lý phiên bản'),
        table(['Scope', 'Có trong compile?', 'Có lúc chạy?', 'Đóng gói?', 'Ví dụ'], [
          ['<code>compile</code> (mặc định)', '✓', '✓', '✓', 'Thư viện nghiệp vụ'],
          ['<code>provided</code>', '✓', 'Do môi trường cấp', '✗', 'Servlet API khi chạy trên Tomcat ngoài'],
          ['<code>runtime</code>', '✗', '✓', '✓', 'JDBC driver (code chỉ dùng interface <code>java.sql</code>)'],
          ['<code>test</code>', 'Chỉ test', 'Chỉ test', '✗', 'JUnit, Mockito, AssertJ'],
        ]),
        p('Với nhiều module hoặc nhiều thư viện cùng họ, hãy đặt phiên bản <strong>một chỗ duy nhất</strong>. <strong>BOM</strong> (Bill of Materials) là một pom chỉ chứa danh sách phiên bản tương thích; bạn <em>import</em> nó rồi khai báo dependency không cần ghi version:'),
        code(J`
<dependencyManagement>
  <dependencies>
    <dependency>
      <groupId>org.junit</groupId>
      <artifactId>junit-bom</artifactId>
      <version>5.13.4</version>
      <type>pom</type>
      <scope>import</scope>
    </dependency>
  </dependencies>
</dependencyManagement>

<dependencies>
  <dependency>
    <groupId>org.junit.jupiter</groupId>
    <artifactId>junit-jupiter</artifactId>   <!-- không cần version: lấy từ BOM -->
    <scope>test</scope>
  </dependency>
</dependencies>
`, { lang: 'xml' }),
        note('Đây chính là cách Spring Boot hoạt động: <code>spring-boot-starter-parent</code> (hoặc <code>spring-boot-dependencies</code>) là một BOM khổng lồ, nên bạn khai báo <code>spring-boot-starter-web</code> mà không ghi version, và mọi thư viện đi kèm tương thích với nhau.'),

        h('5. Xung đột dependency'),
        p('Dependency có dependency của riêng nó (<em>transitive</em>). Khi hai nhánh kéo về hai phiên bản khác nhau của cùng một thư viện, Maven chọn <strong>phiên bản gần gốc nhất</strong> trong cây ("nearest wins"), Gradle mặc định chọn <strong>phiên bản cao nhất</strong>. Kết quả có thể là <code>NoSuchMethodError</code> hay <code>ClassNotFoundException</code> lúc chạy.'),
        code(J`
./mvnw dependency:tree -Dverbose -Dincludes=com.google.guava   # ai kéo guava về, phiên bản nào bị loại?
`, { lang: 'bash' }),
        code(J`
<dependency>
  <groupId>com.example</groupId>
  <artifactId>some-lib</artifactId>
  <version>2.0</version>
  <exclusions>
    <exclusion>                                   <!-- loại bỏ một dependency phụ -->
      <groupId>commons-logging</groupId>
      <artifactId>commons-logging</artifactId>
    </exclusion>
  </exclusions>
</dependency>
`, { lang: 'xml' }),
        ul([
          '<code>mvn dependency:analyze</code> chỉ ra thư viện khai báo thừa hoặc dùng mà quên khai báo.',
          'Dùng Dependabot hoặc Renovate để nhận pull request tự động khi có bản vá bảo mật.',
          '<strong>Chuỗi cung ứng:</strong> chỉ thêm thư viện có cộng đồng và bảo trì rõ ràng; mỗi dependency là một phần mã bạn phải tin tưởng.',
          '<code>SNAPSHOT</code> là bản đang phát triển, thay đổi liên tục; bản phát hành (<code>1.2.0</code>) thì bất biến. Không dùng SNAPSHOT trong sản phẩm.',
        ]),

        h('6. Nhiều module và profile'),
        code(J`
<!-- pom.xml gốc (parent) -->
<groupId>com.example</groupId>
<artifactId>library-parent</artifactId>
<version>1.0.0-SNAPSHOT</version>
<packaging>pom</packaging>

<modules>
  <module>core</module>     <!-- domain + nghiệp vụ -->
  <module>cli</module>      <!-- giao diện dòng lệnh, phụ thuộc core -->
</modules>
`, { lang: 'xml' }),
        code(J`
<!-- cli/pom.xml -->
<parent>
  <groupId>com.example</groupId>
  <artifactId>library-parent</artifactId>
  <version>1.0.0-SNAPSHOT</version>
</parent>
<artifactId>cli</artifactId>

<dependencies>
  <dependency>
    <groupId>com.example</groupId>
    <artifactId>core</artifactId>
    <version>§{project.version}</version>
  </dependency>
</dependencies>
`, { lang: 'xml' }),
        p('Profile cho phép bật/tắt cấu hình theo môi trường:'),
        code(J`
<profiles>
  <profile>
    <id>integration</id>
    <build>
      <plugins>
        <plugin>
          <artifactId>maven-failsafe-plugin</artifactId>
        </plugin>
      </plugins>
    </build>
  </profile>
</profiles>
`, { lang: 'xml' }),
        tip('Đừng nhét quá nhiều logic vào profile (ví dụ chuỗi kết nối DB theo môi trường). Cấu hình ứng dụng nên đến từ biến môi trường hoặc <code>application.yml</code> theo profile của Spring (bài 32), không phải lúc build.'),

        h('7. Gradle (Kotlin DSL) để đọc hiểu'),
        code(J`
// build.gradle.kts
plugins {
    java
}

group = "com.example"
version = "1.0.0-SNAPSHOT"

java {
    toolchain { languageVersion = JavaLanguageVersion.of(25) }   // Gradle tự tải đúng JDK
}

repositories { mavenCentral() }

dependencies {
    implementation("com.google.guava:guava:33.4.0-jre")     // vào compile + runtime, không lộ ra module dùng nó
    runtimeOnly("org.postgresql:postgresql:42.7.7")
    testImplementation(platform("org.junit:junit-bom:5.13.4"))   // BOM
    testImplementation("org.junit.jupiter:junit-jupiter")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.test { useJUnitPlatform() }
`, { lang: 'kotlin', title: 'build.gradle.kts' }),
        table(['Gradle', 'Tương đương Maven'], [
          ['<code>implementation</code>', '<code>compile</code> (không lộ cho module phụ thuộc vào bạn)'],
          ['<code>api</code> (plugin <code>java-library</code>)', '<code>compile</code> và lộ ra cho người dùng module'],
          ['<code>compileOnly</code>', '<code>provided</code>'],
          ['<code>runtimeOnly</code>', '<code>runtime</code>'],
          ['<code>testImplementation</code>', '<code>test</code>'],
        ]),
        code(J`
./gradlew build                    # biên dịch + test + đóng gói
./gradlew test --tests "*OrderServiceTest"
./gradlew dependencies             # cây dependency
./gradlew :cli:run                 # chạy task trong module cli
`, { lang: 'bash' }),
        note('Gradle có <strong>version catalog</strong> (<code>gradle/libs.versions.toml</code>) để quản lý phiên bản tập trung và <strong>build cache</strong> để tránh làm lại việc đã làm. Với toolchain, bạn khai báo "Java 25" và Gradle tự tìm hoặc tải JDK.'),
      ],
      summary: [
        'Maven: <code>pom.xml</code> khai báo; quy ước thư mục chuẩn; <code>compile → test → package → verify → install</code>.',
        'Dùng wrapper (<code>mvnw</code>/<code>gradlew</code>) và commit nó cùng dự án.',
        'Phiên bản một chỗ: properties + <code>dependencyManagement</code> + BOM (Spring Boot chính là BOM).',
        'Xung đột dependency: dùng <code>dependency:tree</code>; cẩn thận SNAPSHOT và chuỗi cung ứng.',
        'Maven và Gradle giải cùng bài toán; chọn theo đội và nhu cầu.',
      ],
      exercises: [
        { title: 'Dự án Maven đầu tiên', desc: 'Tạo dự án Maven <code>library</code> (không dùng IDE wizard), cấu hình Java 25, thêm JUnit, viết một test đơn giản và chạy <code>./mvnw clean verify</code>.', hint: '<code>mvn archetype:generate -DarchetypeArtifactId=maven-archetype-quickstart</code> rồi sửa <code>pom.xml</code>; hoặc tự tạo thư mục theo quy ước.' },
        { title: 'Tách module', desc: 'Chia dự án thành <code>core</code> và <code>cli</code>. Chạy <code>./mvnw -pl cli -am package</code> và quan sát thứ tự build.', hint: 'Module <code>cli</code> khai báo dependency tới <code>core</code> với <code>${project.version}</code>; parent đặt <code>packaging = pom</code>.' },
        { title: 'Gây và gỡ xung đột', desc: 'Thêm hai thư viện cùng kéo về hai phiên bản khác nhau của một dependency chung. Dùng <code>dependency:tree -Dverbose</code> để tìm, rồi ép phiên bản bằng <code>dependencyManagement</code> hoặc <code>exclusions</code>.', hint: 'Ví dụ cặp thư viện cùng phụ thuộc Guava hoặc SLF4J.' },
        { title: 'Dịch sang Gradle', desc: 'Dịch <code>pom.xml</code> của bạn sang <code>build.gradle.kts</code> (bằng tay, rồi thử <code>gradle init</code> để so sánh) và xác nhận cùng một kết quả test.', hint: 'Dùng <code>java.toolchain</code> thay cho <code>maven.compiler.release</code>.' },
      ],
      quiz: [
        { q: 'Scope nào hợp cho JDBC driver (code chỉ dùng <code>java.sql.*</code>)?', options: ['<code>test</code>', '<code>provided</code>', '<code>runtime</code>', '<code>compile</code> bắt buộc'], answer: 2, explain: 'Driver chỉ cần lúc chạy; code biên dịch dựa trên interface chuẩn của JDK.' },
        { q: 'BOM dùng để làm gì?', options: ['Đóng gói jar', 'Cung cấp danh sách phiên bản tương thích để bạn khỏi ghi version cho từng dependency', 'Chạy test', 'Tạo wrapper'], answer: 1, explain: 'Import BOM trong <code>dependencyManagement</code> giúp thống nhất phiên bản; Spring Boot cung cấp BOM của riêng nó.' },
        { q: 'Khi hai nhánh dependency kéo về hai phiên bản khác nhau, Maven mặc định chọn?', options: ['Phiên bản cao nhất', 'Phiên bản thấp nhất', 'Phiên bản gần gốc nhất trong cây (nearest wins)', 'Cả hai'], answer: 2, explain: 'Maven áp dụng "nearest wins". Gradle mặc định chọn bản cao nhất. Dùng <code>dependency:tree</code> để chẩn đoán.' },
        { q: 'Vì sao nên commit Maven Wrapper vào dự án?', options: ['Để chạy nhanh hơn', 'Để mọi người và CI dùng cùng phiên bản Maven mà không cần cài thủ công', 'Bắt buộc theo luật Maven', 'Để bỏ test'], answer: 1, explain: 'Wrapper tải đúng phiên bản Maven đã chỉ định, giúp build có thể lặp lại.' },
      ],
    },

    /* ───────────────────────── BÀI 25 ───────────────────────── */
    25: {
      time: '100 phút', level: 'Trung cấp',
      goals: [
        'Hiểu mô hình dữ liệu của Git: working tree, staging area, commit, branch, remote',
        'Thành thạo luồng làm việc hằng ngày: branch, commit, push, pull request, review',
        'Phân biệt merge và rebase; giải quyết conflict',
        'Hoàn tác an toàn: restore, reset, revert, reflog',
        'Viết commit message tốt; thiết lập .gitignore cho dự án Java',
      ],
      blocks: [
        h('1. Mô hình tư duy'),
        code(J`
Working tree  ──git add──►  Staging area (index)  ──git commit──►  Repository cục bộ  ──git push──►  Remote (origin)
 (file bạn sửa)            (nhóm thay đổi sẽ vào commit)          (lịch sử commit)                  (GitHub/GitLab)
`, { lang: 'text' }),
        ul([
          'Mỗi <strong>commit</strong> là một ảnh chụp toàn bộ dự án, kèm tác giả, thời gian, thông điệp và <strong>con trỏ tới commit cha</strong>. Lịch sử là một đồ thị.',
          '<strong>Branch</strong> chỉ là một cái nhãn trỏ tới một commit; tạo branch rất rẻ. <code>HEAD</code> trỏ tới branch bạn đang đứng.',
          '<strong>Staging area</strong> cho phép bạn chọn chính xác thay đổi nào vào commit tiếp theo.',
        ]),

        h('2. Thiết lập và vòng lặp hằng ngày'),
        code(J`
git config --global user.name  "Tên Của Bạn"
git config --global user.email "ban@example.com"
git config --global init.defaultBranch main
git config --global pull.rebase true          # pull = fetch + rebase, lịch sử gọn hơn

git init                                      # tạo repo mới   (hoặc: git clone <url>)
git status                                    # luôn kiểm tra trước khi làm gì
git add src/main/java/App.java                # đưa file vào staging (git add -p để chọn từng đoạn)
git commit -m "feat(loan): reject loans beyond member limit"
git log --oneline --graph --decorate -15
git diff                                      # thay đổi chưa staged
git diff --staged                             # thay đổi sẽ vào commit
`, { lang: 'bash' }),

        h('3. .gitignore cho dự án Java'),
        code(J`
# Build
target/
build/
out/
*.class
*.jar
!.mvn/wrapper/maven-wrapper.jar

# IDE
.idea/
*.iml
.vscode/
.settings/
.classpath
.project

# Hệ điều hành
.DS_Store
Thumbs.db

# Bí mật và cấu hình cục bộ: KHÔNG BAO GIỜ commit
.env
*.pem
application-local.yml
`, { lang: 'bash', title: '.gitignore' }),
        warn('<strong>Đừng bao giờ commit mật khẩu, API key, token.</strong> Xoá khỏi commit sau đó không đủ: lịch sử vẫn còn và bot quét GitHub tìm khoá liên tục. Nếu lỡ commit, hãy <strong>thu hồi/đổi khoá ngay</strong> rồi mới dọn lịch sử.'),

        h('4. Branch và luồng làm việc'),
        code(J`
git switch main
git pull                                      # cập nhật main
git switch -c feature/loan-limit              # tạo và chuyển sang branch mới

# … sửa code, commit nhiều lần …

git push -u origin feature/loan-limit         # đẩy lên, lần đầu đặt upstream
# Mở Pull Request trên GitHub/GitLab → review → merge → xoá branch
`, { lang: 'bash' }),
        table(['Mô hình', 'Đặc điểm', 'Phù hợp'], [
          ['<strong>Trunk-based</strong>', 'Branch ngắn (vài giờ), merge vào main thường xuyên; dùng feature flag', 'Đội có CI/CD tốt, phát hành liên tục'],
          ['<strong>GitHub Flow</strong>', 'Main luôn deploy được; mỗi thay đổi một branch + PR', 'Hầu hết đội web/dịch vụ (khuyến nghị bắt đầu)'],
          ['<strong>Gitflow</strong>', 'Nhiều branch dài hạn (develop, release, hotfix)', 'Phần mềm phát hành theo phiên bản, hỗ trợ nhiều bản cũ'],
        ]),
        tip('Branch càng sống lâu thì conflict càng đau. Giữ branch nhỏ và ngắn, rebase hoặc merge main vào thường xuyên.'),

        h('5. Merge và rebase'),
        code(J`
Trước:            main:    A───B───C
                                \
                  feature:       D───E

Merge (main vào feature, hoặc feature vào main):
                  main:    A───B───C───────M
                                \         /
                  feature:       D───E───┘          giữ nguyên lịch sử thật, có commit hợp nhất M

Rebase feature lên main:
                  main:    A───B───C
                                    \
                  feature:           D'──E'         "dời" D, E sang sau C (commit mới D', E')
`, { lang: 'text' }),
        table(['', 'merge', 'rebase'], [
          ['Lịch sử', 'Giữ nguyên, có commit hợp nhất', 'Thẳng, gọn'],
          ['Viết lại commit', 'Không', 'Có (commit mới, hash mới)'],
          ['An toàn trên branch chung', 'Có', '<strong>Không</strong>: đừng rebase thứ người khác đã pull'],
        ]),
        code(J`
git switch feature/loan-limit
git fetch origin
git rebase origin/main                        # cập nhật branch của bạn lên đầu main
git push --force-with-lease                   # chỉ khi branch là CỦA RIÊNG BẠN sau khi rebase
`, { lang: 'bash' }),
        warn('Quy tắc vàng: <strong>chỉ rebase những commit chưa chia sẻ cho ai</strong>. Dùng <code>--force-with-lease</code> thay cho <code>--force</code>: nó từ chối nếu người khác đã đẩy thứ gì lên branch đó.'),

        h('6. Giải quyết conflict'),
        p('Conflict xảy ra khi hai bên sửa cùng một đoạn. Git đánh dấu trong file:'),
        code(J`
<<<<<<< HEAD
    private static final int MAX_LOANS = 3;
=======
    private static final int MAX_LOANS = 5;
>>>>>>> feature/loan-limit
`, { lang: 'text' }),
        ol([
          'Mở file, chọn (hoặc kết hợp) nội dung đúng, xoá các dòng <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt;</code>, <code>=======</code>, <code>&gt;&gt;&gt;&gt;&gt;&gt;&gt;</code>.',
          '<code>git add file</code> rồi <code>git rebase --continue</code> (hoặc <code>git commit</code> nếu đang merge).',
          'Chạy test trước khi đẩy: conflict hay làm hỏng logic mà không báo lỗi biên dịch.',
          'Muốn bỏ cuộc: <code>git rebase --abort</code> / <code>git merge --abort</code>.',
        ]),

        h('7. Hoàn tác và cứu dữ liệu'),
        table(['Muốn', 'Lệnh', 'Ghi chú'], [
          ['Bỏ thay đổi chưa commit của một file', '<code>git restore file</code>', 'Mất thay đổi, không hoàn lại được'],
          ['Bỏ file khỏi staging', '<code>git restore --staged file</code>', 'Giữ nguyên nội dung file'],
          ['Sửa commit gần nhất (chưa push)', '<code>git commit --amend</code>', 'Viết lại commit'],
          ['Huỷ một commit đã chia sẻ', '<code>git revert &lt;hash&gt;</code>', 'Tạo commit đảo ngược, an toàn cho lịch sử chung'],
          ['Lùi branch cục bộ về commit cũ', '<code>git reset --hard &lt;hash&gt;</code>', 'Nguy hiểm: bỏ thay đổi chưa commit'],
          ['Cất tạm việc đang làm dở', '<code>git stash</code> / <code>git stash pop</code>', 'Hữu ích khi cần đổi branch gấp'],
          ['Tìm lại commit "đã mất"', '<code>git reflog</code>', 'Git ghi lại mọi lần HEAD di chuyển (khoảng 90 ngày)'],
          ['Tìm commit gây lỗi', '<code>git bisect</code>', 'Tìm nhị phân giữa bản tốt và bản hỏng'],
        ]),
        tip('Lỡ <code>reset --hard</code> nhầm? Chạy <code>git reflog</code>, tìm hash trước đó rồi <code>git reset --hard &lt;hash&gt;</code>. Hầu hết "mất mát" trong Git đều cứu được nếu đã commit.'),

        h('8. Commit message và Pull Request tốt'),
        ul([
          '<strong>Một commit = một thay đổi có ý nghĩa</strong>, chạy được và test qua. Đừng gộp "sửa lỗi + định dạng lại + tính năng mới".',
          'Dòng đầu ≤ 72 ký tự, thể mệnh lệnh: "Add loan limit", không phải "Added" hay "fixes".',
          'Dùng <strong>Conventional Commits</strong>: <code>feat:</code>, <code>fix:</code>, <code>refactor:</code>, <code>test:</code>, <code>docs:</code>, <code>chore:</code>, có thể kèm phạm vi <code>feat(loan):</code>. Công cụ tự sinh changelog và số phiên bản.',
          'Thân commit giải thích <strong>vì sao</strong>, không lặp lại diff.',
          'PR nhỏ (dưới ~400 dòng), mô tả bối cảnh, cách kiểm tra, ảnh chụp nếu có UI; tự review diff trước khi nhờ người khác.',
          'Khi review: góp ý về mã, không phải con người; phân biệt "phải sửa" và "gợi ý".',
        ]),
        code(J`
feat(loan): reject loans beyond member limit

A member could borrow unlimited items because LoanService only
checked availability. Add a per-member limit (default 3) and a
LoanLimitExceededException so the CLI can show a clear message.

Closes #12
`, { lang: 'text', title: 'Ví dụ commit tốt' }),
        code(J`
git tag -a v1.0.0 -m "First stable release"
git push origin v1.0.0                        # tag đánh dấu bản phát hành
`, { lang: 'bash' }),
      ],
      summary: [
        'Working tree → staging → commit → push. Branch chỉ là con trỏ, rất rẻ.',
        'Một branch ngắn cho mỗi thay đổi, qua Pull Request; main luôn ở trạng thái chạy được.',
        'Rebase cho branch riêng, merge cho chung; không rebase thứ người khác đã pull.',
        'Hoàn tác an toàn: <code>restore</code>, <code>revert</code>; cứu bằng <code>reflog</code>.',
        'Không bao giờ commit bí mật; viết commit nhỏ, thông điệp rõ ràng.',
      ],
      exercises: [
        { title: 'Repo đầu tiên', desc: 'Tạo repo cho dự án Thư viện, viết <code>.gitignore</code> chuẩn, commit ban đầu, tạo repo trống trên GitHub và đẩy lên.', hint: 'Kiểm tra bằng <code>git status</code> rằng thư mục <code>target/</code> và file IDE không bị theo dõi.' },
        { title: 'Tạo và giải quyết conflict', desc: 'Tạo hai branch cùng sửa một dòng của cùng một file, merge cả hai vào main và tự giải quyết conflict. Lặp lại bằng rebase để thấy khác biệt.', hint: '<code>git log --oneline --graph --all</code> trước và sau để so sánh hình dạng lịch sử.' },
        { title: 'Cứu commit đã mất', desc: 'Commit 3 lần, <code>git reset --hard HEAD~2</code>, rồi dùng <code>reflog</code> để khôi phục cả hai commit.', hint: '<code>git reflog</code> hiện hash từng bước; <code>git reset --hard &lt;hash&gt;</code>.' },
        { title: 'Quy trình PR đầy đủ', desc: 'Làm ba tính năng nhỏ, mỗi tính năng trên một branch riêng, mở PR, tự review, dùng <code>squash and merge</code> hoặc <code>rebase and merge</code>. Viết thông điệp commit theo Conventional Commits.', hint: 'Bật branch protection cho <code>main</code> để thực hành quy trình thật.' },
      ],
      quiz: [
        { q: 'Bạn lỡ commit một API key lên GitHub. Việc ĐẦU TIÊN cần làm là gì?', options: ['Xoá file rồi commit lại', 'Thu hồi/đổi khoá ngay lập tức', 'Xoá repo', 'Đổi tên branch'], answer: 1, explain: 'Khoá đã lộ phải coi là bị lộ: thu hồi trước, rồi mới dọn lịch sử. Bot quét repo công khai trong vài phút.' },
        { q: 'Khi nào KHÔNG nên rebase?', options: ['Trên branch cá nhân chưa push', 'Trên commit mà đồng nghiệp đã pull về', 'Khi muốn lịch sử thẳng', 'Khi cập nhật branch lên main mới nhất'], answer: 1, explain: 'Rebase tạo commit mới với hash mới; người khác đã dựa trên commit cũ sẽ bị xung đột lịch sử.' },
        { q: 'Cách an toàn để huỷ tác dụng của một commit đã được đẩy lên branch chung?', options: ['<code>git reset --hard</code> rồi <code>push --force</code>', '<code>git revert &lt;hash&gt;</code>', 'Xoá file .git', '<code>git stash</code>'], answer: 1, explain: '<code>revert</code> tạo một commit mới đảo ngược thay đổi mà không viết lại lịch sử chung.' },
        { q: 'Lệnh nào giúp tìm lại một commit tưởng như đã mất sau <code>reset --hard</code>?', options: ['<code>git log</code>', '<code>git reflog</code>', '<code>git blame</code>', '<code>git status</code>'], answer: 1, explain: '<code>reflog</code> ghi lại mọi vị trí HEAD đã đi qua, kể cả commit không còn nằm trên branch nào.' },
      ],
    },

    /* ───────────────────────── BÀI 26 ───────────────────────── */
    26: {
      time: '150 phút', level: 'Trung cấp',
      goals: [
        'Thiết kế bảng với khoá chính, khoá ngoại và các ràng buộc',
        'Viết truy vấn SELECT với WHERE, JOIN, GROUP BY, subquery, CTE, window function',
        'Hiểu index và đọc kế hoạch thực thi bằng EXPLAIN',
        'Nắm transaction, ACID và các mức cô lập; hiểu vì sao SQL injection xảy ra và cách phòng',
        'Gọi database từ Java bằng JDBC với PreparedStatement',
      ],
      blocks: [
        h('1. Chuẩn bị môi trường'),
        p('Bài này dùng <strong>PostgreSQL</strong> (cú pháp chuẩn gần như dùng được ở mọi hệ quản trị quan hệ). Cách nhanh nhất là chạy bằng Docker:'),
        code(J`
docker run --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=shop -p 5432:5432 -d postgres:17
docker exec -it pg psql -U postgres -d shop      # mở dòng lệnh SQL
`, { lang: 'bash' }),
        note('Mật khẩu <code>dev</code> chỉ dành cho máy cá nhân khi học. Không bao giờ dùng mật khẩu như vậy cho môi trường thật.'),

        h('2. Thiết kế bảng (DDL)'),
        code(J`
CREATE TABLE customers (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email       VARCHAR(255) NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE products (
    id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name   VARCHAR(200)  NOT NULL,
    price  NUMERIC(12,2) NOT NULL CHECK (price >= 0),
    stock  INT           NOT NULL DEFAULT 0 CHECK (stock >= 0)
);

CREATE TABLE orders (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id  BIGINT      NOT NULL REFERENCES customers(id),
    status       VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
    order_id    BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id  BIGINT NOT NULL REFERENCES products(id),
    quantity    INT    NOT NULL CHECK (quantity > 0),
    unit_price  NUMERIC(12,2) NOT NULL,         -- chụp giá tại thời điểm mua
    PRIMARY KEY (order_id, product_id)
);
`, { lang: 'sql', title: 'schema.sql' }),
        ul([
          '<strong>Khoá chính</strong> định danh duy nhất mỗi dòng; <strong>khoá ngoại</strong> (<code>REFERENCES</code>) bảo đảm tham chiếu hợp lệ; <code>UNIQUE</code>, <code>NOT NULL</code>, <code>CHECK</code> đặt luật ngay trong database: đây là lớp bảo vệ cuối cùng, không thể bị bỏ qua bởi một bug ở code Java.',
          'Tiền dùng <code>NUMERIC(p,s)</code>, không dùng <code>FLOAT/DOUBLE</code> (cùng lý do như <code>BigDecimal</code> trong Java).',
          'Thời gian dùng <code>TIMESTAMPTZ</code> (lưu UTC): khớp với <code>Instant</code> ở bài 16.',
          'Lưu <code>unit_price</code> trong <code>order_items</code> vì giá sản phẩm có thể đổi sau này.',
        ]),

        h('3. Thêm, sửa, xoá dữ liệu (DML)'),
        code(J`
INSERT INTO customers (email, name) VALUES
    ('an@example.com', 'An'),
    ('binh@example.com', 'Bình');

INSERT INTO products (name, price, stock) VALUES
    ('Laptop', 1500.00, 5), ('Chuột', 20.00, 100), ('Bàn phím', 45.50, 40);

UPDATE products SET stock = stock - 1 WHERE id = 1;           -- LUÔN có WHERE
DELETE FROM products WHERE stock = 0;                          -- kiểm tra bằng SELECT cùng WHERE trước

INSERT INTO products (name, price) VALUES ('Tai nghe', 80)
RETURNING id;                                                  -- PostgreSQL: lấy id vừa tạo
`, { lang: 'sql' }),
        warn('<code>UPDATE</code> hoặc <code>DELETE</code> thiếu <code>WHERE</code> sẽ tác động <strong>toàn bộ bảng</strong>. Thói quen tốt: viết <code>SELECT</code> với cùng điều kiện, kiểm tra kết quả, rồi mới đổi sang <code>UPDATE/DELETE</code>; chạy trong transaction để có thể <code>ROLLBACK</code>.'),

        h('4. Truy vấn SELECT'),
        code(J`
SELECT name, price
FROM products
WHERE price BETWEEN 20 AND 100 AND stock > 0
ORDER BY price DESC
LIMIT 10 OFFSET 0;

SELECT name FROM products WHERE name ILIKE '%chuột%';          -- tìm không phân biệt hoa thường
SELECT * FROM customers WHERE email IS NULL;                   -- NULL phải dùng IS NULL, không phải = NULL
`, { lang: 'sql' }),
        note('<strong>NULL không phải giá trị, mà là "không biết".</strong> <code>NULL = NULL</code> cho ra NULL (không phải true); <code>COUNT(cột)</code> bỏ qua NULL còn <code>COUNT(*)</code> thì không; mọi phép tính với NULL cho NULL. Đây là nguồn lỗi nghiệp vụ rất phổ biến.'),
        h3('JOIN'),
        code(J`
-- INNER JOIN: chỉ dòng khớp ở cả hai bên
SELECT o.id, c.name, o.status
FROM orders o
JOIN customers c ON c.id = o.customer_id;

-- LEFT JOIN: giữ mọi khách hàng, kể cả chưa có đơn (cột đơn hàng là NULL)
SELECT c.name, COUNT(o.id) AS order_count
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id, c.name;
`, { lang: 'sql' }),
        table(['JOIN', 'Kết quả'], [
          ['<code>INNER JOIN</code>', 'Chỉ các cặp khớp điều kiện'],
          ['<code>LEFT JOIN</code>', 'Tất cả bên trái, bên phải NULL nếu không khớp'],
          ['<code>RIGHT JOIN</code>', 'Ngược lại (ít dùng; đảo bảng và dùng LEFT)'],
          ['<code>FULL JOIN</code>', 'Tất cả hai bên'],
          ['<code>CROSS JOIN</code>', 'Tích Descartes (mọi cặp)'],
        ]),
        h3('Gom nhóm và tổng hợp'),
        code(J`
-- Doanh thu từng khách, chỉ những khách trên 1000
SELECT c.name,
       SUM(oi.quantity * oi.unit_price) AS revenue,
       COUNT(DISTINCT o.id)             AS orders
FROM customers c
JOIN orders o       ON o.customer_id = c.id
JOIN order_items oi ON oi.order_id   = o.id
WHERE o.status <> 'CANCELLED'                 -- lọc dòng TRƯỚC khi gom
GROUP BY c.id, c.name
HAVING SUM(oi.quantity * oi.unit_price) > 1000   -- lọc nhóm SAU khi gom
ORDER BY revenue DESC;
`, { lang: 'sql' }),
        h3('Subquery, CTE và window function'),
        code(J`
-- CTE (WITH): đặt tên cho truy vấn con để dễ đọc
WITH revenue AS (
    SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total
    FROM orders o JOIN order_items oi ON oi.order_id = o.id
    GROUP BY o.customer_id
)
SELECT c.name, r.total
FROM revenue r JOIN customers c ON c.id = r.customer_id
WHERE r.total > (SELECT AVG(total) FROM revenue);          -- subquery: cao hơn trung bình

-- Window function: tính trên "cửa sổ" dòng mà không gộp dòng
SELECT name, price,
       RANK()      OVER (ORDER BY price DESC)  AS price_rank,
       ROW_NUMBER() OVER (ORDER BY id)         AS seq,
       price - AVG(price) OVER ()              AS diff_from_avg
FROM products;

-- Top 1 đơn mới nhất của mỗi khách
SELECT * FROM (
    SELECT o.*, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn
    FROM orders o
) t WHERE rn = 1;
`, { lang: 'sql' }),

        h('5. Index và EXPLAIN'),
        p('Không có index, database phải đọc <strong>toàn bộ bảng</strong> (sequential scan). Index (mặc định là B-tree) giống mục lục sách: tìm nhanh theo giá trị cột, đổi lại tốn thêm dung lượng và làm chậm thao tác ghi.'),
        code(J`
CREATE INDEX idx_orders_customer ON orders (customer_id);          -- cột hay dùng ở JOIN/WHERE
CREATE INDEX idx_orders_status_created ON orders (status, created_at DESC);   -- index nhiều cột: thứ tự cột quan trọng

EXPLAIN ANALYZE
SELECT * FROM orders WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 20;
-- Tìm "Index Scan" (tốt) so với "Seq Scan" (đọc cả bảng) và thời gian thực "actual time"
`, { lang: 'sql' }),
        ul([
          'Khoá chính và <code>UNIQUE</code> tự có index. <strong>Khoá ngoại thì không tự có</strong> trong PostgreSQL: hãy tạo index cho cột khoá ngoại thường dùng để JOIN.',
          'Index nhiều cột <code>(a, b)</code> giúp truy vấn lọc theo <code>a</code> hoặc <code>a và b</code>, nhưng <em>không</em> giúp truy vấn chỉ lọc theo <code>b</code>.',
          'Hàm bao quanh cột (<code>WHERE lower(email) = …</code>) làm index thường vô dụng, trừ khi tạo index trên biểu thức đó.',
          'Đừng tạo index "cho chắc": mỗi index làm chậm <code>INSERT/UPDATE</code>. Hãy đo bằng <code>EXPLAIN ANALYZE</code> trên dữ liệu đủ lớn.',
        ]),

        h('6. Transaction và ACID'),
        p('Transaction gom nhiều lệnh thành <strong>một đơn vị</strong>: hoặc tất cả thành công, hoặc không có gì xảy ra.'),
        code(J`
BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 1;
UPDATE accounts SET balance = balance + 100 WHERE id = 2;
COMMIT;            -- hoặc ROLLBACK; nếu có lỗi giữa chừng
`, { lang: 'sql', title: 'Chuyển tiền' }),
        table(['Chữ cái', 'Nghĩa', 'Ý nghĩa thực tế'], [
          ['<strong>A</strong>tomicity', 'Nguyên tử', 'Tất cả hoặc không gì cả'],
          ['<strong>C</strong>onsistency', 'Nhất quán', 'Ràng buộc luôn được thoả sau mỗi transaction'],
          ['<strong>I</strong>solation', 'Cô lập', 'Transaction đồng thời không "nhìn thấy" dữ liệu dở dang của nhau'],
          ['<strong>D</strong>urability', 'Bền vững', 'Đã commit thì không mất dù hệ thống sập'],
        ]),
        table(['Mức cô lập', 'Dirty read', 'Non-repeatable read', 'Phantom read'], [
          ['READ COMMITTED (mặc định PostgreSQL)', 'Không', 'Có thể', 'Có thể'],
          ['REPEATABLE READ', 'Không', 'Không', 'Không (trong PostgreSQL)'],
          ['SERIALIZABLE', 'Không', 'Không', 'Không'],
        ]),
        note('Mức cô lập càng cao càng an toàn nhưng càng nhiều xung đột phải thử lại. Phần lớn ứng dụng dùng mặc định và dùng khoá/ràng buộc cho các trường hợp quan trọng (ví dụ <code>SELECT … FOR UPDATE</code> khi trừ tồn kho). Giai đoạn 5 (bài 41) sẽ quay lại cùng <code>@Transactional</code>.'),

        h('7. Thiết kế: chuẩn hoá'),
        ul([
          '<strong>Chuẩn hoá</strong> = mỗi sự thật được lưu đúng một chỗ, tránh dữ liệu lặp và mâu thuẫn. Ví dụ không lưu tên khách trong từng dòng đơn hàng; chỉ lưu <code>customer_id</code>.',
          'Quan hệ nhiều-nhiều cần <strong>bảng trung gian</strong> (như <code>order_items</code> nối orders và products).',
          '<strong>Phi chuẩn hoá có chủ đích</strong> (lưu <code>unit_price</code>, cột tổng hợp) khi cần lịch sử hoặc hiệu năng; hãy ghi chú lý do.',
        ]),

        h('8. SQL từ Java: JDBC an toàn'),
        warn('<strong>SQL injection</strong>: nối chuỗi người dùng nhập vào câu lệnh cho phép kẻ tấn công thay đổi ý nghĩa truy vấn. Ví dụ nhập <code>x\' OR \'1\'=\'1</code> vào ô email. <strong>Luôn dùng tham số hoá (<code>PreparedStatement</code>)</strong>, không bao giờ nối chuỗi.'),
        code(J`
// SAI: nối chuỗi
String sql = "SELECT * FROM customers WHERE email = '" + email + "'";

// ĐÚNG: tham số hoá
String sql = "SELECT id, name FROM customers WHERE email = ?";
try (Connection conn = DriverManager.getConnection(url, user, password);
     PreparedStatement ps = conn.prepareStatement(sql)) {
    ps.setString(1, email);
    try (ResultSet rs = ps.executeQuery()) {
        while (rs.next()) {
            System.out.println(rs.getLong("id") + " " + rs.getString("name"));
        }
    }
}
`),
        code(J`
// Transaction trong JDBC
try (Connection conn = dataSource.getConnection()) {
    conn.setAutoCommit(false);
    try (var debit  = conn.prepareStatement("UPDATE accounts SET balance = balance - ? WHERE id = ?");
         var credit = conn.prepareStatement("UPDATE accounts SET balance = balance + ? WHERE id = ?")) {
        debit.setBigDecimal(1, amount);  debit.setLong(2, from);  debit.executeUpdate();
        credit.setBigDecimal(1, amount); credit.setLong(2, to);   credit.executeUpdate();
        conn.commit();
    } catch (SQLException e) {
        conn.rollback();
        throw e;
    }
}
`),
        tip('Mỗi lần mở kết nối là việc tốn kém, nên ứng dụng thật dùng <strong>connection pool</strong> (HikariCP, mặc định trong Spring Boot). Ở Spring bạn sẽ không viết mấy dòng JDBC thô này nữa, nhưng hiểu chúng giúp bạn hiểu JPA/Spring Data đang làm gì phía dưới.'),
      ],
      summary: [
        'Ràng buộc (PK, FK, UNIQUE, CHECK, NOT NULL) là lớp bảo vệ dữ liệu quan trọng nhất.',
        '<code>WHERE</code> lọc dòng trước khi gom; <code>HAVING</code> lọc nhóm sau khi gom; NULL cần <code>IS NULL</code>.',
        'JOIN, CTE và window function giải được phần lớn truy vấn báo cáo.',
        'Index tăng tốc đọc, giảm tốc ghi; đo bằng <code>EXPLAIN ANALYZE</code>.',
        'Transaction cho tính toàn vẹn; ACID; mặc định thường đủ.',
        'Luôn dùng <code>PreparedStatement</code>; không nối chuỗi SQL.',
      ],
      exercises: [
        { title: 'Dựng schema và dữ liệu mẫu', desc: 'Chạy PostgreSQL bằng Docker, tạo schema trên và thêm ít nhất 5 khách, 10 sản phẩm, 20 đơn hàng với nhiều mặt hàng.', hint: 'Dùng <code>generate_series(1, 1000)</code> để sinh dữ liệu hàng loạt phục vụ thử index.' },
        { title: 'Truy vấn báo cáo', desc: 'Viết các truy vấn: (1) 3 sản phẩm bán chạy nhất, (2) khách hàng chưa từng mua gì, (3) doanh thu theo tháng, (4) với mỗi khách, đơn hàng gần nhất.', hint: '(2) dùng <code>LEFT JOIN … WHERE o.id IS NULL</code>; (3) <code>date_trunc(\'month\', created_at)</code>; (4) <code>ROW_NUMBER() OVER (PARTITION BY …)</code>.' },
        { title: 'Đo tác dụng của index', desc: 'Sinh 1 triệu dòng vào bảng <code>orders</code>. Chạy <code>EXPLAIN ANALYZE</code> lọc theo <code>customer_id</code> trước và sau khi tạo index; so sánh thời gian và loại scan.', hint: 'Nhớ chạy <code>ANALYZE orders;</code> sau khi nạp dữ liệu để cập nhật thống kê.' },
        { title: 'Tấn công và phòng thủ', desc: 'Viết method Java tìm khách theo email bằng nối chuỗi, chứng minh rằng đầu vào <code>x\' OR \'1\'=\'1</code> trả về mọi khách. Sau đó sửa bằng <code>PreparedStatement</code>.', hint: 'Chỉ thử trên database học tập của chính bạn.' },
      ],
      quiz: [
        { q: 'Vì sao <code>WHERE email = NULL</code> không trả về dòng nào?', options: ['Cú pháp sai', 'So sánh bằng với NULL cho ra NULL (không phải true)', 'Email không được là NULL', 'Cần dùng LIKE'], answer: 1, explain: 'Dùng <code>IS NULL</code>. Mọi phép so sánh thông thường với NULL cho kết quả "không biết".' },
        { q: 'Khác biệt giữa <code>WHERE</code> và <code>HAVING</code>?', options: ['Không có khác biệt', '<code>WHERE</code> lọc dòng trước khi gom nhóm; <code>HAVING</code> lọc nhóm sau khi gom', '<code>HAVING</code> chỉ dùng cho JOIN', '<code>WHERE</code> chỉ dùng cho số'], answer: 1, explain: 'Điều kiện trên kết quả hàm tổng hợp (SUM, COUNT…) phải đặt trong HAVING.' },
        { q: 'Cách phòng chống SQL injection hiệu quả nhất?', options: ['Cắt bỏ dấu nháy đơn trong đầu vào', 'Dùng PreparedStatement với tham số', 'Chặn chuỗi "OR"', 'Dùng chữ hoa'], answer: 1, explain: 'Tham số hoá tách mã SQL khỏi dữ liệu nên dữ liệu không bao giờ được hiểu là câu lệnh.' },
        { q: 'Index nhiều cột <code>(status, created_at)</code> KHÔNG giúp truy vấn nào?', options: ['<code>WHERE status = \'A\'</code>', '<code>WHERE status = \'A\' ORDER BY created_at</code>', '<code>WHERE created_at > …</code> (không lọc status)', 'Cả hai truy vấn đầu'], answer: 2, explain: 'Index nhiều cột theo nguyên tắc "tiền tố bên trái": nó hiệu quả khi truy vấn dùng cột đầu tiên.' },
      ],
    },

  });
})();
