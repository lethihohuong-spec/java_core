(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 1 ───────────────────────── */
    1: {
      time: '120 phút', level: 'Mới bắt đầu',
      goals: [
        'Biết bộ công cụ cần có và vai trò của từng thứ: JDK, IDE, Maven/Gradle, Git, Docker, terminal',
        'Cài và kiểm tra JDK 25; đặt JAVA_HOME và PATH đúng cách',
        'Cài và cấu hình IntelliJ IDEA (hoặc một IDE thay thế) để chạy được Java 25',
        'Cài Git, tạo SSH key, kết nối GitHub; cài Docker và chạy container đầu tiên',
        'Dùng được các lệnh terminal cơ bản và tự chẩn đoán lỗi cài đặt thường gặp',
      ],
      blocks: [
        h('1. Bạn cần những gì?'),
        table(['Công cụ', 'Để làm gì', 'Khi nào cần'], [
          ['<strong>JDK 25</strong>', 'Biên dịch và chạy Java (có <code>javac</code>, <code>java</code>, <code>jshell</code>, <code>jar</code>…)', 'Ngay từ bài đầu'],
          ['<strong>IDE</strong> (IntelliJ IDEA)', 'Viết code, gợi ý, debug, tái cấu trúc, chạy test', 'Ngay từ bài đầu'],
          ['<strong>Maven / Gradle</strong>', 'Build, quản lý thư viện', 'Từ giai đoạn 3 (bài 24); tạo sẵn ở bài 2'],
          ['<strong>Git</strong> + tài khoản GitHub', 'Lưu lịch sử, làm việc nhóm, nộp bài', 'Từ giai đoạn 1 (dự án cuối giai đoạn)'],
          ['<strong>Docker</strong>', 'Chạy PostgreSQL, Redis, Kafka… không cần cài lên máy', 'Từ giai đoạn 3 (SQL) trở đi'],
          ['<strong>Terminal</strong>', 'Chạy lệnh, đọc log, thao tác Git/Docker/Maven', 'Mọi lúc'],
        ]),
        note('Bạn có thể làm những bài đầu của khoá chỉ với <strong>JDK + một trình soạn thảo</strong>. Nhưng nên cài đủ ngay từ bây giờ: cài đặt môi trường là việc dễ phát sinh lỗi nhất với người mới, và làm một lần cho xong sẽ đỡ gián đoạn về sau.'),

        h('2. Cài JDK 25'),
        h3('Chọn bản phân phối (distribution)'),
        p('<strong>OpenJDK</strong> là mã nguồn chung; nhiều tổ chức build và phân phối nó. Về lập trình, chúng gần như giống nhau: đều theo chuẩn Java SE 25. Java 25 là bản <strong>LTS</strong> (hỗ trợ dài hạn, phát hành tháng 9/2025), và là bản khoá học nhắm tới.'),
        table(['Bản phân phối', 'Ghi chú'], [
          ['<strong>Eclipse Temurin</strong> (Adoptium)', 'Phổ biến, trung lập, miễn phí, ổn định: lựa chọn mặc định cho người mới'],
          ['Amazon Corretto', 'Của AWS, miễn phí, phù hợp nếu triển khai trên AWS'],
          ['Microsoft Build of OpenJDK', 'Của Microsoft, tích hợp tốt với Azure/Windows'],
          ['Azul Zulu', 'Nhiều tuỳ chọn gói, có bản thương mại'],
          ['Oracle JDK', 'Bản của Oracle; kiểm tra điều khoản giấy phép trước khi dùng trong công ty'],
        ]),
        warn('Cần <strong>JDK</strong> (có trình biên dịch <code>javac</code>), không phải chỉ JRE. Nếu <code>java -version</code> chạy được nhưng <code>javac -version</code> báo "not recognized", bạn đang cài thiếu bộ công cụ phát triển.'),
        h3('Windows 11 (PowerShell)'),
        code(J`
# Cách 1: winget (có sẵn trên Windows 11). Tìm đúng tên gói trước:
winget search Temurin
winget install EclipseAdoptium.Temurin.25.JDK       # nếu tên gói khác, dùng id lấy từ lệnh search

# Cách 2: tải bộ cài .msi từ https://adoptium.net  (nhớ tích "Set JAVA_HOME variable" và "Add to PATH")
`, { lang: 'bash', title: 'Cài JDK' }),
        h3('macOS và Linux'),
        code(J`
# macOS (Homebrew)
brew install --cask temurin@25

# Linux: ưu tiên SDKMAN (bài 2) để dễ đổi phiên bản; hoặc trình quản lý gói của bản phân phối:
sudo apt install openjdk-25-jdk        # nếu kho của bản Ubuntu/Debian của bạn đã có gói này
`, { lang: 'bash' }),
        note('Tên gói và phiên bản cụ thể thay đổi theo thời gian. Nếu một lệnh ở trên báo không tìm thấy gói, đó là bình thường: dùng <code>winget search</code> / <code>brew search</code> / trang tải của Adoptium để lấy tên đúng.'),
        h3('JAVA_HOME và PATH'),
        p('Nhiều công cụ (Maven, Gradle, IDE) tìm JDK qua biến môi trường <code>JAVA_HOME</code>, còn lệnh <code>java</code>/<code>javac</code> được tìm qua <code>PATH</code>. Trình cài đặt thường tự lo; nếu không, đặt thủ công:'),
        code(J`
# Windows PowerShell — đặt vĩnh viễn cho người dùng hiện tại (sửa đường dẫn cho khớp máy bạn)
[Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Eclipse Adoptium\jdk-25.0.1.8-hotspot", "User")
# Thêm %JAVA_HOME%\bin vào Path: Settings → System → About → Advanced system settings → Environment Variables → Path → New
# Mở một cửa sổ PowerShell MỚI rồi kiểm tra:
echo $env:JAVA_HOME
`, { lang: 'bash' }),
        code(J`
# macOS / Linux — thêm vào ~/.zshrc hoặc ~/.bashrc
export JAVA_HOME="$(/usr/libexec/java_home -v 25)"      # macOS
# export JAVA_HOME=/usr/lib/jvm/temurin-25-jdk-amd64     # Linux (ví dụ)
export PATH="$JAVA_HOME/bin:$PATH"
`, { lang: 'bash' }),
        h3('Kiểm tra'),
        code(J`
java -version
javac -version
`, { lang: 'bash', out: 'openjdk version "25.0.x" 2025-09-16 LTS\nOpenJDK Runtime Environment Temurin-25.0.x (build 25.0.x+y-LTS)\nOpenJDK 64-Bit Server VM Temurin-25.0.x (build 25.0.x+y-LTS, mixed mode, sharing)\njavac 25.0.x' }),
        p('Cả hai lệnh phải báo <strong>25</strong>. Nếu <code>java -version</code> ra phiên bản khác, bạn còn một JDK cũ đứng trước trong <code>PATH</code>.'),
        table(['Triệu chứng', 'Nguyên nhân thường gặp', 'Cách xử lý'], [
          ['<code>java</code> is not recognized (Windows)', 'Chưa có JDK trong <code>PATH</code>, hoặc dùng cửa sổ terminal cũ mở trước khi cài', 'Thêm <code>%JAVA_HOME%\\bin</code> vào <code>Path</code>; đóng và mở lại terminal'],
          ['<code>javac</code> not found, <code>java</code> chạy được', 'Chỉ có JRE', 'Cài JDK'],
          ['<code>java -version</code> ra 17 hoặc 21', 'JDK cũ đứng trước trong <code>PATH</code>', 'Chạy <code>where java</code> (Windows) hoặc <code>which -a java</code> để thấy thứ tự; đặt JDK 25 lên trước hoặc gỡ bản cũ'],
          ['<code>UnsupportedClassVersionError</code>', 'Class biên dịch bằng Java mới hơn JVM đang chạy', 'Chạy bằng JDK ≥ phiên bản đã biên dịch'],
          ['Maven/IDE báo "release version 25 not supported"', 'Maven/IDE đang dùng JDK cũ', 'Chỉnh <code>JAVA_HOME</code> / chọn SDK 25 trong IDE'],
        ]),

        h('3. IDE: IntelliJ IDEA'),
        p('IDE giúp bạn viết nhanh và ít lỗi hơn nhiều so với trình soạn thảo thường: gợi ý code, bắt lỗi ngay khi gõ, điều hướng, tái cấu trúc an toàn, debug, chạy test. <strong>IntelliJ IDEA</strong> là lựa chọn phổ biến nhất cho Java/Spring.'),
        table(['IDE', 'Ghi chú'], [
          ['<strong>IntelliJ IDEA</strong>', 'Hỗ trợ Java/Spring tốt nhất. Bản miễn phí đủ cho khoá học; kiểm tra trang tải của JetBrains để biết cách phân chia bản hiện hành (JetBrains đang thay đổi cách đóng gói các bản)'],
          ['VS Code + Extension Pack for Java', 'Nhẹ, miễn phí; thêm Spring Boot Extension Pack cho Spring'],
          ['Eclipse', 'Miễn phí, lâu đời; Spring Tools có sẵn'],
        ]),
        ol([
          'Cài IntelliJ IDEA (trang JetBrains, hoặc <code>winget install JetBrains.IntelliJIDEA.Community</code> nếu tên gói đó còn tồn tại; dùng <code>winget search IntelliJ</code> để kiểm tra).',
          '<strong>New Project</strong> → chọn Java, build system <strong>Maven</strong>, <strong>JDK 25</strong> (nếu chưa có: mục JDK → <em>Download JDK</em> → chọn Temurin 25 ngay trong IDE).',
          'Đặt Group <code>com.example</code>, Artifact <code>hello</code>; bỏ tích tạo file mẫu nếu bạn muốn tự viết.',
          'Vào <strong>File → Project Structure</strong> kiểm tra: <em>SDK</em> = 25 và <em>Language level</em> = 25.',
          'Bật định dạng khi lưu: <em>Settings → Tools → Actions on Save → Reformat code</em> và <em>Optimize imports</em>.',
        ]),
        table(['Việc', 'Phím tắt (Windows/Linux)', 'macOS'], [
          ['Tìm mọi thứ (file, class, lệnh, cài đặt)', '<code>Shift</code> nhấn hai lần', 'Giống'],
          ['Gợi ý sửa lỗi / hành động nhanh', '<code>Alt+Enter</code>', '<code>⌥↩</code>'],
          ['Chạy chương trình', '<code>Shift+F10</code>', '<code>⌃R</code>'],
          ['Debug', '<code>Shift+F9</code>', '<code>⌃D</code>'],
          ['Đi tới định nghĩa', '<code>Ctrl+B</code> hoặc <code>Ctrl+Click</code>', '<code>⌘B</code>'],
          ['Định dạng lại code', '<code>Ctrl+Alt+L</code>', '<code>⌘⌥L</code>'],
          ['Đổi tên an toàn (refactor)', '<code>Shift+F6</code>', '<code>⇧F6</code>'],
          ['Sinh code (getter, constructor…)', '<code>Alt+Insert</code>', '<code>⌘N</code>'],
          ['Gõ nhanh <code>main</code>, <code>sout</code>', 'gõ <code>psvm</code>, <code>sout</code> + <code>Tab</code>', 'Giống'],
        ]),
        tip('Học <strong>Alt+Enter</strong> và <strong>Shift Shift</strong> trước tiên: hai phím này giải quyết đa số tình huống "làm sao để…?". Sau đó thêm refactor <code>Shift+F6</code>. Đừng cố nhớ hết, mỗi tuần thêm hai phím.'),

        h('4. Maven và Gradle'),
        ul([
          'Dự án mẫu ở các bài sau (và mọi dự án Spring Initializr) <strong>có sẵn wrapper</strong> (<code>mvnw</code>/<code>gradlew</code>): chạy bằng <code>./mvnw …</code> và tự tải đúng phiên bản, nên <strong>không bắt buộc</strong> cài Maven/Gradle toàn cục.',
          'IntelliJ có kèm Maven riêng; bạn chỉ cần cài Maven vào máy nếu muốn gõ lệnh <code>mvn</code> ở bất kỳ đâu hoặc để tạo wrapper lần đầu (<code>mvn wrapper:wrapper</code>).',
        ]),
        code(J`
# Nếu muốn cài toàn cục (tuỳ chọn). Tên gói có thể thay đổi: dùng search để kiểm tra
winget search Maven                    # Windows
brew install maven                     # macOS
sdk install maven                      # SDKMAN (bài 2)

mvn -v                                 # kiểm tra: phải thấy "Java version: 25..."
`, { lang: 'bash' }),
        note('Dòng <code>Java version</code> trong kết quả của <code>mvn -v</code> cho biết Maven đang dùng JDK nào: nếu không phải 25, kiểm tra lại <code>JAVA_HOME</code>.'),

        h('5. Git và GitHub'),
        code(J`
winget search Git.Git                  # rồi: winget install Git.Git     (Windows; hoặc tải từ git-scm.com)
brew install git                       # macOS

git --version

git config --global user.name  "Tên Của Bạn"
git config --global user.email "ban@example.com"
git config --global init.defaultBranch main
git config --global core.autocrlf true            # Windows: tự đổi kiểu xuống dòng; macOS/Linux dùng: input
`, { lang: 'bash' }),
        p('Kết nối GitHub bằng <strong>SSH key</strong> (an toàn hơn gõ mật khẩu):'),
        code(J`
ssh-keygen -t ed25519 -C "ban@example.com"       # Enter để chấp nhận đường dẫn mặc định; nên đặt passphrase
cat ~/.ssh/id_ed25519.pub                         # PowerShell: Get-Content ~/.ssh/id_ed25519.pub
# Sao chép dòng in ra → GitHub → Settings → SSH and GPG keys → New SSH key → dán vào

ssh -T git@github.com                             # kiểm tra: "Hi <tên>! You've successfully authenticated…"
`, { lang: 'bash' }),
        warn('Chỉ chia sẻ file <strong>.pub</strong> (khoá công khai). File <code>id_ed25519</code> (khoá riêng) <strong>không bao giờ</strong> được gửi cho ai, đưa lên GitHub, hay đặt trong thư mục dự án.'),
        tip('GitHub CLI (<code>gh</code>) giúp tạo repo, mở Pull Request ngay từ terminal: <code>gh auth login</code>, <code>gh repo create</code>, <code>gh pr create</code>. Rất tiện khi học theo quy trình ở bài 25.'),

        h('6. Docker'),
        p('Docker chạy ứng dụng trong <strong>container</strong>: môi trường đóng gói sẵn, cô lập, giống nhau trên mọi máy. Trong khoá học, bạn dùng nó chủ yếu để chạy <strong>PostgreSQL, Redis, Kafka</strong>… chỉ bằng một lệnh, rồi xoá đi không để lại rác.'),
        table(['Lựa chọn', 'Ghi chú'], [
          ['<strong>Docker Desktop</strong>', 'Dễ nhất cho người mới (Windows/macOS). Công ty lớn có thể cần giấy phép trả phí: kiểm tra điều khoản'],
          ['Rancher Desktop / Podman Desktop', 'Miễn phí, lựa chọn thay thế; lệnh gần như giống nhau'],
          ['Linux', 'Cài Docker Engine trực tiếp qua trình quản lý gói'],
        ]),
        ul([
          '<strong>Windows:</strong> Docker Desktop dùng <strong>WSL 2</strong>. Nếu được hỏi, bật WSL 2 và khởi động lại máy; phải bật ảo hoá (Virtualization) trong BIOS nếu chưa bật.',
          'Phân bổ vừa đủ tài nguyên (ví dụ 4 GB RAM) trong cài đặt Docker Desktop, kẻo máy bị chậm.',
        ]),
        code(J`
docker --version
docker run hello-world                              # kéo image nhỏ, chạy rồi in lời chào: Docker đã hoạt động

# Thử một cơ sở dữ liệu thật (dùng ở giai đoạn 3):
docker run --name pg -e POSTGRES_PASSWORD=dev -p 5432:5432 -d postgres:17
docker ps                                           # container nào đang chạy
docker logs pg                                      # xem log
docker stop pg && docker rm pg                      # dừng rồi xoá khi xong
`, { lang: 'bash' }),
        warn('<code>docker system prune</code> xoá container dừng, network và image không dùng: hữu ích khi đầy ổ đĩa nhưng <strong>xoá dữ liệu</strong> nếu bạn đang để dữ liệu quan trọng trong container không gắn volume. Đọc kỹ câu hỏi xác nhận trước khi gõ <code>y</code>.'),

        h('7. Terminal cơ bản'),
        p('Phần lớn công cụ trong khoá học dùng dòng lệnh. Trên Windows, dùng <strong>Windows Terminal</strong> với PowerShell (hoặc Git Bash; hoặc WSL 2 nếu bạn thích môi trường Linux). Các lệnh hay dùng:'),
        table(['Việc', 'PowerShell', 'bash (macOS/Linux/Git Bash)'], [
          ['Thư mục hiện tại', '<code>pwd</code>', '<code>pwd</code>'],
          ['Liệt kê file', '<code>ls</code> (hoặc <code>dir</code>)', '<code>ls -la</code>'],
          ['Đổi thư mục', '<code>cd folder</code>, <code>cd ..</code>', 'Giống'],
          ['Tạo thư mục', '<code>mkdir hello</code>', '<code>mkdir -p hello</code>'],
          ['Xem nội dung file', '<code>cat file</code> / <code>Get-Content file</code>', '<code>cat file</code>'],
          ['Tìm chuỗi trong file', '<code>Select-String "x" file</code>', '<code>grep "x" file</code>'],
          ['Biến môi trường', '<code>$env:JAVA_HOME</code>', '<code>$JAVA_HOME</code>'],
          ['Tìm chương trình trong PATH', '<code>where.exe java</code> hoặc <code>Get-Command java</code>', '<code>which java</code>'],
          ['Dừng chương trình đang chạy', '<code>Ctrl+C</code>', '<code>Ctrl+C</code>'],
        ]),
        tip('Nhấn <strong>Tab</strong> để tự hoàn thành tên file/thư mục, mũi tên lên để gọi lại lệnh cũ, <code>Ctrl+R</code> (bash) để tìm lệnh đã gõ. Dùng vài ngày là thành phản xạ.'),

        h('8. Danh sách kiểm tra cuối bài'),
        code(J`
java -version            # → 25
javac -version           # → 25
git --version
docker --version
docker run hello-world   # → "Hello from Docker!"
ssh -T git@github.com    # → "successfully authenticated"
mvn -v                   # (nếu đã cài toàn cục) → "Java version: 25"
`, { lang: 'bash' }),
        p('Nếu mọi dòng đều đạt, môi trường của bạn đã sẵn sàng. Bài sau sẽ dựng dự án đầu tiên.'),
      ],
      summary: [
        'Cần JDK 25 (có javac), IDE, Git (+GitHub), Docker, và quen với terminal; Maven/Gradle đã có sẵn qua wrapper.',
        '<code>java -version</code> và <code>javac -version</code> đều phải báo 25; nếu không, kiểm tra <code>PATH</code> và <code>JAVA_HOME</code>.',
        'Dùng SSH key cho GitHub; không bao giờ chia sẻ khoá riêng.',
        'Docker dùng để chạy dịch vụ phụ trợ (PostgreSQL…) mà không cài lên máy.',
      ],
      exercises: [
        { title: 'Cài và xác minh JDK 25', desc: 'Cài JDK 25, mở một cửa sổ terminal <em>mới</em>, chạy <code>java -version</code>, <code>javac -version</code>, in <code>JAVA_HOME</code>. Chụp lại kết quả (hoặc dán vào ghi chú).', hint: 'Dùng <code>where.exe java</code> hoặc <code>which -a java</code> để thấy mọi bản java trong PATH và thứ tự ưu tiên.' },
        { title: 'Tạo dự án trong IntelliJ', desc: 'Tạo dự án Maven <code>hello</code> với JDK 25, viết class có <code>main</code> in "Xin chào", chạy bằng <code>Shift+F10</code>. Thử gõ cố tình sai một chữ để quan sát cách IDE báo lỗi và dùng <code>Alt+Enter</code> để sửa.', hint: 'Gõ <code>psvm</code> + Tab và <code>sout</code> + Tab để sinh nhanh.' },
        { title: 'GitHub qua SSH', desc: 'Tạo SSH key, thêm vào GitHub, kiểm tra bằng <code>ssh -T git@github.com</code>. Tạo một repo trống tên <code>java-spring-journey</code> và <code>git clone</code> bằng địa chỉ SSH.', hint: 'Địa chỉ SSH dạng <code>git@github.com:tên-bạn/java-spring-journey.git</code>.' },
        { title: 'Container đầu tiên', desc: 'Chạy <code>hello-world</code>, rồi PostgreSQL bằng <code>docker run</code> như trên. Dùng <code>docker exec -it pg psql -U postgres</code> vào dòng lệnh SQL, gõ <code>SELECT version();</code>, rồi dừng và xoá container.', hint: 'Nếu cổng 5432 đã bị chiếm, đổi thành <code>-p 5433:5432</code>.' },
      ],
      quiz: [
        { q: 'Vì sao <code>javac -version</code> báo "not recognized" dù <code>java -version</code> chạy được?', options: ['Do hệ điều hành lỗi', 'Máy chỉ có JRE hoặc <code>bin</code> của JDK chưa nằm trong PATH', 'Do cần cài Maven', 'Do Java 25 không có javac'], answer: 1, explain: 'JDK mới có trình biên dịch <code>javac</code>. Cần cài JDK và đảm bảo thư mục <code>bin</code> của nó nằm trong PATH.' },
        { q: 'Nên chia sẻ file nào của cặp SSH key với GitHub?', options: ['<code>id_ed25519</code> (khoá riêng)', '<code>id_ed25519.pub</code> (khoá công khai)', 'Cả hai', 'Không file nào, dùng mật khẩu'], answer: 1, explain: 'Chỉ khoá công khai (.pub) được đưa lên GitHub. Khoá riêng phải giữ bí mật tuyệt đối.' },
        { q: 'Mục đích chính của Docker trong khoá học này?', options: ['Viết code Java', 'Chạy các dịch vụ phụ trợ như PostgreSQL, Redis mà không phải cài lên máy', 'Thay thế Git', 'Biên dịch Java'], answer: 1, explain: 'Một lệnh <code>docker run</code> dựng dịch vụ, xong thì xoá sạch.' },
        { q: '<code>java -version</code> báo 21 trong khi bạn đã cài JDK 25. Nguyên nhân nhiều khả năng nhất?', options: ['JDK 25 bị hỏng', 'Một JDK 21 khác đứng trước trong PATH', 'Cần khởi động lại IntelliJ', 'Maven chưa cài'], answer: 1, explain: 'Hệ điều hành chạy bản <code>java</code> đầu tiên tìm thấy trong PATH. Dùng <code>where.exe java</code>/<code>which -a java</code> để kiểm tra thứ tự.' },
      ],
    },

    /* ───────────────────────── BÀI 2 ───────────────────────── */
    2: {
      time: '90 phút', level: 'Mới bắt đầu',
      goals: [
        'Hiểu cấu trúc thư mục chuẩn của một dự án Java và quy tắc package/tên file',
        'Đọc và viết được pom.xml / build.gradle.kts tối thiểu chạy được chương trình Java 25',
        'Biết cách biên dịch và chạy thủ công bằng javac/java để hiểu IDE và Maven làm gì',
        'Quản lý nhiều phiên bản JDK với SDKMAN (hoặc công cụ tương đương) và cố định phiên bản cho dự án',
        'Thiết lập các file "vệ sinh" của repo: .gitignore, .editorconfig, README',
      ],
      blocks: [
        h('1. Một dự án Java gồm những gì?'),
        code(J`
hello/
├── pom.xml                             file build (Maven)  — hoặc build.gradle.kts (Gradle)
├── .gitignore  .editorconfig  README.md
└── src/
    ├── main/
    │   ├── java/                       mã nguồn
    │   │   └── com/example/hello/
    │   │       └── App.java            package com.example.hello  →  thư mục com/example/hello
    │   └── resources/                  file cấu hình, tài nguyên (application.yml sau này)
    └── test/
        ├── java/                       mã test (JUnit)
        └── resources/
`, { lang: 'text' }),
        p('Đây là <strong>quy ước chuẩn của Maven</strong> (Gradle dùng cùng bố cục). Mọi công cụ, IDE và thành viên mới trong nhóm đều hiểu nó ngay, nên đừng tự sáng tạo.'),
        h3('Quy tắc về package và tên file'),
        ul([
          '<strong>Tên package khớp thư mục:</strong> <code>package com.example.hello;</code> thì file nằm ở <code>com/example/hello/</code>.',
          'Quy ước tên package: <strong>tên miền đảo ngược, chữ thường</strong> (<code>com.congty.duan</code>). Nếu chưa có tên miền, dùng <code>com.example</code> hoặc <code>io.github.tên-bạn</code>.',
          'Một file có thể chứa một class <code>public</code>, và <strong>tên file phải trùng tên class đó</strong>: class <code>public class App</code> nằm trong <code>App.java</code> (đúng cả hoa/thường).',
          'Tên class: <code>PascalCase</code>; method/biến: <code>camelCase</code>; hằng số: <code>UPPER_SNAKE_CASE</code>; package: chữ thường không gạch dưới.',
        ]),

        h('2. Biên dịch và chạy thủ công'),
        p('Trước khi dùng công cụ tự động, hãy làm bằng tay một lần để biết bên dưới có gì:'),
        code(J`
package com.example.hello;

public class App {
    public static void main(String[] args) {
        System.out.println("Xin chào từ " + App.class.getName());
    }
}
`, { title: 'src/main/java/com/example/hello/App.java' }),
        code(J`
# Từ thư mục gốc dự án
javac -d out src/main/java/com/example/hello/App.java     # biên dịch: tạo out/com/example/hello/App.class
java -cp out com.example.hello.App                        # chạy: classpath = out, tên class đầy đủ
`, { lang: 'bash', out: 'Xin chào từ com.example.hello.App' }),
        ul([
          '<code>-d out</code>: nơi đặt file <code>.class</code> (giữ nguyên cấu trúc package).',
          '<code>-cp out</code> (<em>classpath</em>): danh sách nơi JVM tìm class. Thư viện bên ngoài (file <code>.jar</code>) cũng được thêm vào đây; việc quản lý chúng tự động chính là lý do có Maven/Gradle.',
          'Phải dùng <strong>tên class đầy đủ</strong> (<code>com.example.hello.App</code>), không phải tên file.',
        ]),
        warn('Lỗi thường gặp: <code>Error: Could not find or load main class App</code>. Nguyên nhân: chạy sai tên class (thiếu package), sai classpath, hoặc đang đứng ở sai thư mục. Hãy kiểm tra theo ba điều đó.'),

        h('3. Maven: pom.xml tối thiểu'),
        code(J`
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
  <modelVersion>4.0.0</modelVersion>

  <groupId>com.example</groupId>
  <artifactId>hello</artifactId>
  <version>1.0.0-SNAPSHOT</version>

  <properties>
    <maven.compiler.release>25</maven.compiler.release>        <!-- biên dịch cho Java 25 -->
    <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
  </properties>

  <build>
    <plugins>
      <plugin>                                                  <!-- đóng gói jar chạy được: java -jar -->
        <artifactId>maven-jar-plugin</artifactId>
        <configuration>
          <archive>
            <manifest>
              <mainClass>com.example.hello.App</mainClass>
            </manifest>
          </archive>
        </configuration>
      </plugin>
    </plugins>
  </build>
</project>
`, { lang: 'xml', title: 'pom.xml' }),
        code(J`
mvn wrapper:wrapper                    # tạo mvnw, mvnw.cmd, .mvn/ (chỉ cần một lần, cần Maven cài sẵn)

./mvnw compile                         # biên dịch
./mvnw package                         # biên dịch + test + đóng gói target/hello-1.0.0-SNAPSHOT.jar
java -jar target/hello-1.0.0-SNAPSHOT.jar
./mvnw clean                           # xoá thư mục target/
`, { lang: 'bash', out: 'Xin chào từ com.example.hello.App' }),
        note('Trên PowerShell chạy wrapper bằng <code>.\\mvnw</code> (hoặc <code>.\\mvnw.cmd</code>). Giai đoạn 3 (bài 24) giải thích sâu: dependency, scope, BOM, nhiều module, profile.'),

        h('4. Gradle: bản tương đương'),
        code(J`
// build.gradle.kts
plugins {
    java
    application
}

group = "com.example"
version = "1.0.0-SNAPSHOT"

java {
    toolchain { languageVersion = JavaLanguageVersion.of(25) }     // Gradle tự tìm / tải JDK 25
}

application {
    mainClass = "com.example.hello.App"
}
`, { lang: 'kotlin', title: 'build.gradle.kts' }),
        code(J`
// settings.gradle.kts
rootProject.name = "hello"
`, { lang: 'kotlin', title: 'settings.gradle.kts' }),
        code(J`
gradle wrapper                         # tạo gradlew, gradlew.bat, gradle/wrapper/
./gradlew run                          # biên dịch rồi chạy class chính
./gradlew build                        # build + test + jar trong build/libs/
`, { lang: 'bash' }),
        table(['Việc', 'Maven', 'Gradle'], [
          ['Biên dịch', '<code>./mvnw compile</code>', '<code>./gradlew compileJava</code>'],
          ['Chạy test', '<code>./mvnw test</code>', '<code>./gradlew test</code>'],
          ['Đóng gói', '<code>./mvnw package</code>', '<code>./gradlew build</code>'],
          ['Dọn dẹp', '<code>./mvnw clean</code>', '<code>./gradlew clean</code>'],
          ['Thư mục kết quả', '<code>target/</code>', '<code>build/</code>'],
        ]),
        tip('Khoá học dùng <strong>Maven</strong> làm chính. Chọn một công cụ và gắn bó trong cùng một dự án: đừng để cả <code>pom.xml</code> và <code>build.gradle.kts</code> cùng tồn tại.'),

        h('5. Quản lý nhiều phiên bản JDK'),
        p('Bạn sẽ gặp dự án chạy Java 17, 21 và 25. Cài đè hoặc sửa biến môi trường bằng tay rất dễ gây nhầm. Các công cụ quản lý phiên bản giải quyết việc này:'),
        table(['Công cụ', 'Nền tảng', 'Ghi chú'], [
          ['<strong>SDKMAN</strong>', 'macOS, Linux, WSL, Git Bash', 'Phổ biến nhất cho Java; quản lý cả Maven, Gradle, Spring Boot CLI'],
          ['<strong>mise</strong> / asdf', 'macOS, Linux, Windows (mise)', 'Quản lý nhiều ngôn ngữ cùng lúc, đọc <code>.tool-versions</code>'],
          ['<strong>IntelliJ</strong> (Download JDK)', 'Mọi nền tảng', 'Tải và chọn JDK ngay trong IDE; không đổi JDK của terminal'],
          ['<strong>Gradle/Maven toolchains</strong>', 'Mọi nền tảng', 'Dự án khai báo "cần Java 25", công cụ tự tìm JDK phù hợp'],
        ]),
        code(J`
# Cài SDKMAN (macOS / Linux / WSL / Git Bash)
curl -s "https://get.sdkman.io" | bash
source "$HOME/.sdkman/bin/sdkman-init.sh"

sdk list java                          # liệt kê các bản JDK; cột Identifier là thứ bạn dùng để cài
sdk install java 25.0.1-tem            # ví dụ Temurin 25 (lấy Identifier đúng từ lệnh list ở trên)
sdk default java 25.0.1-tem            # đặt làm mặc định cho mọi terminal mới
sdk use java 21.0.8-tem                # chỉ đổi cho terminal hiện tại
sdk current java

sdk install maven                      # cài thêm công cụ khác
`, { lang: 'bash' }),
        p('Để <strong>cố định phiên bản cho một dự án</strong>, đặt file <code>.sdkmanrc</code> ở thư mục gốc và chạy <code>sdk env</code>:'),
        code(J`
# .sdkmanrc
java=25.0.1-tem
maven=3.9.11
`, { lang: 'text', title: '.sdkmanrc' }),
        note('Identifier (ví dụ <code>25.0.1-tem</code>) thay đổi theo từng bản vá; luôn lấy từ <code>sdk list java</code>. Trên Windows thuần (PowerShell), SDKMAN không chạy trực tiếp: dùng WSL, Git Bash, hoặc đơn giản là cài JDK 25 bằng winget và để IntelliJ/toolchain lo phần còn lại.'),

        h('6. File "vệ sinh" của repo'),
        code(J`
# .gitignore (rút gọn)
target/
build/
out/
.idea/
*.iml
.vscode/
.DS_Store
Thumbs.db
.env
*.pem
`, { lang: 'text', title: '.gitignore' }),
        code(J`
# .editorconfig — cả đội (và mọi IDE) dùng cùng quy tắc định dạng
root = true

[*]
charset = utf-8
end_of_line = lf
insert_final_newline = true
trim_trailing_whitespace = true
indent_style = space
indent_size = 4

[*.{yml,yaml,json,xml}]
indent_size = 2
`, { lang: 'text', title: '.editorconfig' }),
        code(J`
# hello

Mô tả một dòng dự án làm gì.

## Yêu cầu
- JDK 25

## Chạy
    ./mvnw package
    java -jar target/hello-1.0.0-SNAPSHOT.jar

## Test
    ./mvnw test
`, { lang: 'text', title: 'README.md' }),
        tip('README tốt trả lời được ba câu: <strong>dự án này là gì, cần gì để chạy, chạy bằng lệnh nào</strong>. Hãy tập viết ngay từ dự án đầu tiên; người đọc đầu tiên thường là chính bạn sau ba tháng.'),
        warn('Đặt <code>.gitignore</code> <strong>trước</strong> commit đầu tiên. Nếu <code>target/</code> hay <code>.idea/</code> đã bị commit, thêm vào <code>.gitignore</code> không tự gỡ chúng: phải chạy <code>git rm -r --cached target</code> (bài 25).'),
      ],
      summary: [
        'Cấu trúc chuẩn: <code>src/main/java</code>, <code>src/main/resources</code>, <code>src/test/java</code>; package khớp thư mục; tên file khớp class public.',
        'Biên dịch tay: <code>javac -d out …</code> và <code>java -cp out tên.class.đầy.đủ</code>; Maven/Gradle làm điều đó và quản lý thư viện giúp bạn.',
        'Maven tối thiểu cần <code>maven.compiler.release=25</code>; dùng wrapper (<code>mvnw</code>/<code>gradlew</code>).',
        'SDKMAN / toolchain / IntelliJ để dùng nhiều JDK; <code>.sdkmanrc</code> cố định phiên bản cho dự án.',
        'Repo sạch: <code>.gitignore</code>, <code>.editorconfig</code>, <code>README.md</code> ngay từ đầu.',
      ],
      exercises: [
        { title: 'Biên dịch tay', desc: 'Không dùng IDE hay Maven: tạo cấu trúc thư mục, viết <code>App.java</code> với <code>package com.example.hello</code>, biên dịch bằng <code>javac -d out</code> và chạy bằng <code>java -cp out</code>. Cố tình đặt sai tên class đầy đủ để đọc thông báo lỗi.', hint: 'Dùng tên class đầy đủ (kèm package), không phải đường dẫn file.' },
        { title: 'Dự án Maven hoàn chỉnh', desc: 'Tạo dự án Maven <code>hello</code> với <code>pom.xml</code> như trên, tạo wrapper, <code>./mvnw package</code> rồi <code>java -jar</code>. Xoá cấu hình <code>mainClass</code> trong pom và quan sát lỗi "no main manifest attribute".', hint: 'Nếu chưa có Maven toàn cục, tạo project bằng IntelliJ rồi lấy wrapper từ đó hoặc dùng <code>mvn wrapper:wrapper</code> sau khi cài.' },
        { title: 'Dịch sang Gradle', desc: 'Tạo bản Gradle của cùng dự án trong thư mục khác (<code>hello-gradle</code>) với <code>application</code> plugin và <code>./gradlew run</code>. So sánh số file, độ dài file build, thư mục kết quả.', hint: '<code>gradle init</code> hỏi vài câu rồi sinh sẵn khung; chọn "application", Java, Kotlin DSL.' },
        { title: 'Hai phiên bản JDK', desc: 'Cài thêm JDK 21 bên cạnh JDK 25 (SDKMAN hoặc IntelliJ). Biên dịch cùng một file bằng <code>--release 21</code> và <code>--release 25</code> rồi chạy mỗi bản bằng JDK khác nhau; ghi lại lỗi <code>UnsupportedClassVersionError</code> khi chạy class Java 25 bằng JVM 21.', hint: '<code>javap -v App.class | findstr "major"</code> (Windows) hoặc <code>grep major</code> cho thấy phiên bản class (69 = Java 25).' },
      ],
      quiz: [
        { q: 'File <code>App.java</code> có <code>package com.example.hello;</code>. Nó phải nằm ở đâu?', options: ['Bất kỳ đâu trong <code>src</code>', '<code>src/main/java/com/example/hello/App.java</code>', '<code>src/com.example.hello/App.java</code>', 'Thư mục gốc dự án'], answer: 1, explain: 'Cấu trúc thư mục phải khớp với tên package (mỗi dấu chấm là một cấp thư mục).' },
        { q: 'Vì sao dùng <code>mvnw</code> (wrapper) thay vì <code>mvn</code> đã cài?', options: ['Chạy nhanh hơn', 'Tự tải đúng phiên bản Maven nên mọi người và CI dùng cùng phiên bản', 'Bắt buộc theo luật', 'Để không cần JDK'], answer: 1, explain: 'Wrapper được commit cùng dự án và đảm bảo phiên bản Maven nhất quán.' },
        { q: 'Lệnh nào chạy class <code>App</code> trong package <code>com.example.hello</code> đã biên dịch vào thư mục <code>out</code>?', options: ['<code>java out/App.class</code>', '<code>java -cp out com.example.hello.App</code>', '<code>java App</code>', '<code>javac -cp out App</code>'], answer: 1, explain: 'Cần classpath (<code>-cp out</code>) và tên class đầy đủ (kèm package).' },
        { q: 'Mục đích của file <code>.sdkmanrc</code>?', options: ['Chứa mật khẩu', 'Cố định phiên bản JDK/công cụ cho dự án để mọi người dùng cùng bản', 'Cấu hình Git', 'Tự động biên dịch'], answer: 1, explain: 'Chạy <code>sdk env</code> trong thư mục dự án để chuyển sang đúng phiên bản đã khai báo.' },
      ],
    },

    /* ───────────────────────── BÀI 3 ───────────────────────── */
    3: {
      time: '90 phút', level: 'Mới bắt đầu',
      goals: [
        'Chạy chương trình Java theo ba cách: chạy thẳng file nguồn, javac + java, và jshell',
        'Viết chương trình bằng compact source file và instance main của Java 25; hiểu quy tắc chọn hàm main',
        'Đọc được thông báo lỗi biên dịch và stack trace lúc chạy; tự sửa các lỗi người mới hay gặp',
        'Dùng debugger của IDE: breakpoint, step over/into, xem biến',
        'Biết khi nào chuyển từ file đơn giản sang class đầy đủ',
      ],
      blocks: [
        h('1. Ba cách chạy một chương trình Java'),
        table(['Cách', 'Lệnh', 'Dùng khi'], [
          ['<strong>Chạy thẳng file nguồn</strong>', '<code>java Hello.java</code>', 'Học, thử nghiệm, script nhỏ: không cần bước biên dịch riêng'],
          ['<strong>Biên dịch rồi chạy</strong>', '<code>javac Hello.java</code> → <code>java Hello</code>', 'Hiểu quá trình; dự án nhiều file không dùng build tool'],
          ['<strong>jshell</strong> (REPL)', '<code>jshell</code>', 'Thử nhanh từng biểu thức, kiểm tra một API'],
          ['<strong>IDE / Maven / Gradle</strong>', '<code>Shift+F10</code>, <code>./mvnw …</code>', 'Dự án thật (chủ yếu từ bài 2 trở đi)'],
        ]),
        code(J`
jshell> int x = 6 * 7
x ==> 42

jshell> "java".toUpperCase()
$2 ==> "JAVA"

jshell> List.of(3, 1, 2).stream().sorted().toList()
$3 ==> [1, 2, 3]

jshell> /exit
`, { lang: 'text', title: 'jshell — nhập vào một lệnh Java một lúc' }),
        tip('<code>jshell</code> đã tự <code>import</code> các package thông dụng (<code>java.util.*</code>, <code>java.util.stream.*</code>…). Mỗi khi không chắc một method làm gì, hãy thử ngay ở đó thay vì đoán.'),

        h('2. Chương trình đầu tiên: compact source file (Java 25)'),
        p('Trước đây, "hello world" phải có class, <code>public static void main(String[] args)</code>… quá nhiều khái niệm cho người mới. Java 25 (<code>JEP 512</code>, chính thức) cho phép viết gọn:'),
        code(J`
void main() {
    IO.println("Xin chào, Java 25!");
}
`, { title: 'Hello.java', out: 'Xin chào, Java 25!' }),
        code(J`
java Hello.java
`, { lang: 'bash' }),
        p('Tên class được suy ra từ tên file. Những gì bạn được "tặng" khi viết file kiểu này:'),
        ul([
          '<strong>Không cần khai báo class</strong>: trình biên dịch tự bọc code của bạn vào một class ẩn (tên theo file).',
          '<strong>Method và field cấp cao nhất</strong>: viết thẳng ở ngoài mọi class.',
          '<strong>Tự động <code>import module java.base</code></strong> (bài 17): dùng <code>List</code>, <code>Map</code>, <code>Path</code>, <code>LocalDate</code>… không cần import.',
          '<strong>Lớp tiện ích <code>IO</code></strong> trong <code>java.lang</code>: <code>IO.println</code>, <code>IO.print</code>, <code>IO.readln</code>, sẵn có không cần import.',
          '<strong>Hàm <code>main</code> không cần <code>public static</code></strong> hay <code>String[] args</code> (instance main).',
        ]),
        code(J`
// Calc.java — đọc dữ liệu, tính toán, dùng method và field cấp cao nhất
final double VAT = 0.1;                                       // field

double withVat(double price) {                                // method
    return price * (1 + VAT);
}

void main() {
    String text = IO.readln("Nhập giá (VND): ");              // in lời nhắc rồi đọc một dòng
    double price = Double.parseDouble(text.strip());
    IO.println("Giá sau VAT: " + withVat(price));

    var nums = List.of(3, 1, 2);                              // List dùng được mà không cần import
    IO.println(nums.stream().sorted().toList());
}
`, { title: 'Calc.java', out: 'Nhập giá (VND): 100000\nGiá sau VAT: 110000.00000000001\n[1, 2, 3]' }),
        note('Số <code>110000.00000000001</code> chính là sai số của <code>double</code> mà bài 4 đã nhắc: tiền tệ nên dùng <code>BigDecimal</code> hoặc <code>long</code> theo đơn vị nhỏ nhất.'),

        h('3. Quy tắc chọn hàm main'),
        p('Khi chạy, Java tìm điểm vào theo thứ tự ưu tiên (từ trên xuống, dùng cái đầu tiên tìm thấy):'),
        table(['Ưu tiên', 'Chữ ký', 'Ghi chú'], [
          ['1', '<code>static void main(String[] args)</code>', 'Dạng truyền thống'],
          ['2', '<code>static void main()</code>', 'Static, không tham số'],
          ['3', '<code>void main(String[] args)</code>', 'Instance: JVM tạo một object bằng constructor không tham số rồi gọi'],
          ['4', '<code>void main()</code>', 'Instance, không tham số: dạng ngắn nhất'],
        ]),
        ul([
          'Method <code>main</code> không được <code>private</code>; phải có constructor không tham số có thể truy cập nếu dùng instance main.',
          'Với tham số dòng lệnh, dùng dạng có <code>String[] args</code>.',
        ]),
        code(J`
// Args.java
void main(String[] args) {
    IO.println("Có " + args.length + " tham số");
    for (String a : args) IO.println(" - " + a);
}
`, { title: 'Args.java' }),
        code(J`
java Args.java xin chào "thế giới"
# Có 3 tham số
#  - xin
#  - chào
#  - thế giới
`, { lang: 'bash' }),
        tip('Chạy file nguồn <strong>nhiều file</strong>: từ Java 22, <code>java Main.java</code> có thể dùng các file <code>.java</code> khác nằm cùng thư mục mà không cần biên dịch riêng. Tiện cho bài tập nhỏ có vài class. Dự án thật thì dùng Maven/Gradle (bài 2).'),
        code(J`
#!/usr/bin/env java --source 25
void main() {
    IO.println("Chạy như một script!");
}
`, { lang: 'text', title: 'hello (không đuôi .java) — script trên Linux/macOS' }),
        p('Với dòng đầu <code>#!/usr/bin/env java --source 25</code> và quyền thực thi (<code>chmod +x hello</code>), bạn chạy <code>./hello</code> như một script.'),

        h('4. Từ file đơn giản sang class đầy đủ'),
        p('Compact source file là bậc thang học tập, không phải đích đến. Hai dạng tương đương:'),
        code(J`
// Dạng compact (học tập, script)               // Dạng đầy đủ (dự án thật, Spring Boot)
void main() {                                   public class Hello {
    IO.println("Xin chào");                         public static void main(String[] args) {
}                                                       System.out.println("Xin chào");
                                                    }
                                                }
`, { lang: 'text' }),
        table(['Dùng compact khi', 'Chuyển sang class đầy đủ khi'], [
          ['Học cú pháp, thử ý tưởng, bài tập nhỏ', 'Có nhiều class, package, thư viện ngoài'],
          ['Script tự động hoá nhanh', 'Dùng Maven/Gradle, test, Spring Boot'],
          ['Một file là đủ', 'Cần <code>public</code> API, kế thừa, nhiều lớp tương tác'],
        ]),
        warn('Compact source file <strong>không có <code>package</code></strong> và là một class ẩn; không thể được class khác (ngoài cùng thư mục khi chạy theo kiểu nhiều file) tham chiếu như một thư viện. Spring Boot yêu cầu class và package rõ ràng, nên từ giai đoạn 4 bạn dùng class đầy đủ.'),

        h('5. Đọc lỗi'),
        p('Có hai loại lỗi, xuất hiện ở hai thời điểm khác nhau:'),
        table(['', 'Lỗi biên dịch (compile error)', 'Lỗi lúc chạy (exception)'],  [
          ['Khi nào', 'Trước khi chương trình chạy', 'Trong khi chương trình chạy'],
          ['Nguyên nhân', 'Sai cú pháp, sai kiểu, thiếu khai báo', 'Dữ liệu/trạng thái không như mong đợi'],
          ['IDE', 'Gạch chân đỏ ngay khi gõ', 'Hiện stack trace ở cửa sổ Run'],
        ]),
        code(J`
Main.java:5: error: cannot find symbol
        int total = pricee * 2;
                    ^
  symbol:   variable pricee
  location: class Main
1 error
`, { lang: 'text', title: 'Lỗi biên dịch: đọc từ trên xuống' }),
        p('Cách đọc: <strong>tên file : số dòng</strong> → <strong>mô tả lỗi</strong> → dòng code với dấu <code>^</code> chỉ vị trí → thông tin bổ sung. Chỉ cần đọc <em>lỗi đầu tiên</em>; các lỗi sau thường là hệ quả.'),
        code(J`
Exception in thread "main" java.lang.ArithmeticException: / by zero
	at Calc.divide(Calc.java:7)
	at Calc.main(Calc.java:12)
`, { lang: 'text', title: 'Stack trace lúc chạy' }),
        p('Cách đọc stack trace: <strong>dòng đầu</strong> cho biết <em>loại exception và thông điệp</em>; các dòng <code>at …</code> cho biết <em>chuỗi lời gọi</em>, dòng trên cùng là nơi lỗi xảy ra (<code>Calc.java:7</code>), dòng dưới là nơi gọi nó. Hãy mở đúng file và dòng đó đầu tiên.'),
        table(['Thông báo', 'Thường do', 'Cách sửa'], [
          ['<code>cannot find symbol</code>', 'Gõ sai tên biến/method, thiếu <code>import</code>, quên khai báo', 'Kiểm tra chính tả, hoa/thường; để IDE gợi ý import (<code>Alt+Enter</code>)'],
          ['<code>&#39;;&#39; expected</code>','Thiếu dấu chấm phẩy hoặc ngoặc ở dòng <em>trước</em> đó', 'Xem kỹ dòng trên chỗ báo lỗi'],
          ['<code>incompatible types: possible lossy conversion from double to int</code>', 'Gán số thực vào <code>int</code>', 'Ép kiểu có chủ ý <code>(int) x</code> hoặc đổi kiểu biến'],
          ['<code>missing return statement</code>', 'Method có nhánh không <code>return</code>', 'Thêm <code>return</code> ở mọi nhánh'],
          ['<code>class X is public, should be declared in a file named X.java</code>', 'Tên file không khớp tên class public', 'Đổi tên file hoặc tên class'],
          ['<code>NullPointerException</code>', 'Gọi method trên biến đang là <code>null</code>', 'Tìm biến nào null ở dòng báo lỗi (bài 38)'],
          ['<code>ArrayIndexOutOfBoundsException</code>', 'Chỉ số vượt ngoài mảng', 'Nhớ chỉ số đi từ 0 đến <code>length - 1</code>'],
          ['<code>NumberFormatException</code>', 'Chuỗi không phải số', 'Kiểm tra đầu vào, bắt exception (bài 11)'],
        ]),
        tip('Khi bị kẹt: (1) đọc <strong>toàn bộ</strong> thông báo lỗi, (2) mở đúng file/dòng, (3) thu nhỏ vấn đề (comment bớt code), (4) mới hỏi hoặc tìm kiếm — và khi hỏi, hãy dán nguyên văn lỗi đầu tiên cùng đoạn code liên quan, không chụp ảnh màn hình mờ.'),

        h('6. Debugger — thấy chương trình chạy từng bước'),
        p('<code>System.out.println</code> để "đoán" giá trị là cách chậm. Debugger cho bạn dừng chương trình giữa chừng và quan sát mọi thứ.'),
        code(J`
double average(int[] scores) {
    int sum = 0;
    for (int s : scores) {          // ← đặt breakpoint ở đây (bấm vào lề trái cạnh số dòng)
        sum += s;
    }
    return sum / scores.length;     // lỗi nghiệp vụ: chia nguyên! Debugger giúp bạn thấy sum và kết quả
}
`),
        ol([
          '<strong>Đặt breakpoint:</strong> bấm vào lề trái của dòng (xuất hiện chấm đỏ).',
          '<strong>Chạy ở chế độ Debug</strong> (<code>Shift+F9</code>): chương trình dừng khi tới breakpoint.',
          'Quan sát cửa sổ <strong>Variables</strong> (giá trị biến) và <strong>Frames/Call stack</strong> (ai gọi ai).',
          'Dùng nút điều khiển: <strong>Step Over</strong> (<code>F8</code>: chạy dòng hiện tại), <strong>Step Into</strong> (<code>F7</code>: đi vào method được gọi), <strong>Step Out</strong> (<code>Shift+F8</code>: chạy hết method hiện tại), <strong>Resume</strong> (<code>F9</code>: chạy tiếp tới breakpoint kế).',
          '<strong>Watch / Evaluate Expression</strong> (<code>Alt+F8</code>): gõ biểu thức để xem giá trị ngay (ví dụ <code>sum / (double) scores.length</code>).',
          '<strong>Conditional breakpoint:</strong> chuột phải vào chấm đỏ, đặt điều kiện (ví dụ <code>s &lt; 0</code>) để chỉ dừng khi cần.',
        ]),
        note('Debugger là kỹ năng quan trọng nhất sau khi biết viết code. Hãy tập dùng ngay từ bài đầu tiên: người đọc code bằng debugger học nhanh gấp nhiều lần người chỉ đọc bằng mắt.'),
      ],
      summary: [
        'Chạy thẳng <code>java Hello.java</code>, hoặc <code>javac</code> + <code>java</code>, hoặc thử nhanh bằng <code>jshell</code>.',
        'Compact source file: <code>void main()</code> + <code>IO.println</code>; có sẵn <code>import module java.base</code>; Java chọn main theo thứ tự ưu tiên 4 dạng.',
        'Compact là để học và script; dự án thật dùng class đầy đủ và package.',
        'Đọc lỗi biên dịch từ lỗi đầu tiên; đọc stack trace từ dòng đầu và dòng <code>at</code> trên cùng.',
        'Dùng debugger: breakpoint, step over/into/out, watch, conditional breakpoint.',
      ],
      exercises: [
        { title: 'Ba cách chạy', desc: 'Viết <code>Hello.java</code> kiểu compact và chạy lần lượt bằng: <code>java Hello.java</code>; viết lại dạng class đầy đủ rồi <code>javac</code> + <code>java</code>; rồi thử vài biểu thức trong <code>jshell</code>.', hint: 'Với dạng class đầy đủ, tên file phải là <code>Hello.java</code>.' },
        { title: 'Máy tính tham số', desc: 'Viết <code>Calc.java</code> nhận hai số và một phép toán qua tham số dòng lệnh (<code>java Calc.java 6 * 7</code> — chú ý cần dấu nháy cho <code>*</code> trên một số shell) và in kết quả; xử lý thiếu tham số và số không hợp lệ bằng thông báo rõ ràng.', hint: 'Dùng <code>switch</code> trên toán tử; dùng <code>try/catch (NumberFormatException)</code>.' },
        { title: 'Săn lỗi bằng cách đọc', desc: 'Cho đoạn code có 5 lỗi biên dịch cố tình (sai tên biến, thiếu dấu chấm phẩy, thiếu return, kiểu không tương thích, thiếu import). Sửa từng lỗi theo thứ tự thông báo; ghi lại mỗi lỗi nghĩa là gì và cách bạn nhận ra.', hint: 'Chỉ sửa <em>lỗi đầu tiên</em> rồi biên dịch lại: nhiều lỗi sau có thể tự biến mất.' },
        { title: 'Debug đến cùng', desc: 'Với hàm <code>average</code> ở trên, đặt breakpoint, step qua vòng lặp để xem <code>sum</code> thay đổi, dùng Evaluate Expression để chứng minh <code>sum / scores.length</code> là chia nguyên, rồi sửa lỗi. Thử conditional breakpoint để dừng khi <code>s &lt; 0</code>.', hint: 'Sửa thành <code>(double) sum / scores.length</code>.' },
      ],
      quiz: [
        { q: 'Khác biệt chính của compact source file so với class truyền thống?', options: ['Chạy nhanh hơn', 'Không cần khai báo class, public static hay String[] args; có sẵn IO và import java.base', 'Chỉ chạy trên Linux', 'Không thể dùng List'], answer: 1, explain: 'Trình biên dịch tự bọc code vào class ẩn và nhập sẵn <code>java.base</code>, giảm các khái niệm cần biết khi mới học.' },
        { q: 'Khi đọc stack trace, dòng <code>at …</code> nào cho biết nơi lỗi xảy ra?', options: ['Dòng dưới cùng', 'Dòng <code>at</code> đầu tiên (trên cùng)', 'Dòng ở giữa', 'Dòng cuối của file'], answer: 1, explain: 'Dòng <code>at</code> trên cùng là nơi exception được ném; các dòng dưới là chuỗi lời gọi dẫn tới đó.' },
        { q: 'Trong debugger, <strong>Step Into</strong> khác <strong>Step Over</strong> ở điểm nào?', options: ['Không khác', 'Step Into đi vào bên trong method được gọi; Step Over chạy hết dòng hiện tại mà không đi vào', 'Step Over dừng chương trình', 'Step Into xoá breakpoint'], answer: 1, explain: 'Step Over chạy qua dòng lệnh; Step Into nhảy vào thân method mà dòng đó gọi.' },
        { q: 'Chương trình có cả <code>static void main(String[] args)</code> và <code>void main()</code>. Java chọn cái nào?', options: ['<code>void main()</code>', '<code>static void main(String[] args)</code> (ưu tiên cao nhất)', 'Báo lỗi', 'Chọn ngẫu nhiên'], answer: 1, explain: 'Dạng truyền thống có ưu tiên cao nhất trong thứ tự chọn điểm vào.' },
      ],
    },

    /* ─────────────────────── CHECKPOINT GIAI ĐOẠN 0 ─────────────────────── */
    p0: {
      time: '2–3 giờ', level: 'Mới bắt đầu',
      project: true,
      goals: [
        'Có một repo GitHub làm "nhật ký học" cho cả khoá, với cấu trúc rõ ràng',
        'Viết chương trình đầu tiên (Doctor) kiểm tra chính môi trường của bạn',
        'Xác nhận toàn bộ bộ công cụ hoạt động trước khi sang Giai đoạn 1',
      ],
      blocks: [
        h('1. Đề bài'),
        p('Tạo repo <code>java-spring-journey</code> chứa mọi sản phẩm của khoá học, rồi viết chương trình <strong>Doctor</strong>: một compact source file in báo cáo môi trường (phiên bản Java, hệ điều hành, <code>JAVA_HOME</code>) và kiểm tra các công cụ <code>git</code>, <code>docker</code>, <code>mvn</code> có chạy được không.'),

        h('2. Yêu cầu'),
        h3('A. Repo'),
        ul([
          'Repo công khai hoặc riêng tư trên GitHub tên <code>java-spring-journey</code>, clone bằng SSH.',
          'Có <code>README.md</code> (mô tả, cách chạy), <code>.gitignore</code>, <code>.editorconfig</code> ở gốc.',
          'Thư mục theo giai đoạn: <code>phase0-doctor/</code>, <code>phase0-hello-maven/</code>; các giai đoạn sau sẽ thêm <code>phase1-library-cli/</code>, <code>phase2-link-checker/</code>…',
          'Commit theo Conventional Commits (<code>feat:</code>, <code>docs:</code>, <code>chore:</code>), ít nhất <strong>4 commit</strong> có ý nghĩa; mỗi commit một việc.',
        ]),
        h3('B. Doctor.java (compact source file)'),
        p('Chạy bằng <code>java Doctor.java</code> và in kết quả giống như sau (giá trị tuỳ máy bạn):'),
        code(J`
=== Java Doctor ===
Java      : 25.0.1 (Eclipse Adoptium)            [OK]
JAVA_HOME : C:\Program Files\Eclipse Adoptium\...  [OK]
OS        : Windows 11 (amd64)
Thư mục   : F:\java-spring-journey\phase0-doctor
git       : git version 2.4x.x                    [OK]
docker    : Docker version 2x.x.x                 [OK]
mvn       : Apache Maven 3.9.x                    [KHÔNG TÌM THẤY]
`, { lang: 'text' }),
        ul([
          'Đọc thông tin hệ thống bằng <code>System.getProperty</code> (<code>java.version</code>, <code>java.vendor</code>, <code>os.name</code>, <code>os.arch</code>, <code>user.dir</code>) và <code>System.getenv("JAVA_HOME")</code>.',
          'Chạy các lệnh bên ngoài bằng <code>ProcessBuilder</code>, đọc dòng đầu của kết quả, có <strong>timeout</strong> (5 giây).',
          'Báo <code>[OK]</code> nếu lệnh chạy được, <code>[KHÔNG TÌM THẤY]</code> nếu không (không được crash chương trình).',
          'In cảnh báo nếu <code>java.version</code> không bắt đầu bằng <code>25</code>.',
          'Trả <strong>exit code</strong> khác 0 (<code>System.exit(1)</code>) nếu thiếu công cụ bắt buộc (<code>java</code>, <code>git</code>).',
        ]),
        code(J`
// Gợi ý khung chương trình (hãy tự hoàn thiện)
String run(String... command) {
    try {
        var process = new ProcessBuilder(command).redirectErrorStream(true).start();
        if (!process.waitFor(5, TimeUnit.SECONDS)) {
            process.destroyForcibly();
            return null;                                           // quá thời gian
        }
        String output = new String(process.getInputStream().readAllBytes()).strip();
        return output.lines().findFirst().orElse("");
    } catch (IOException e) {
        return null;                                               // không có lệnh này
    } catch (InterruptedException e) {
        Thread.currentThread().interrupt();                        // khôi phục cờ ngắt (bài 18)
        return null;
    }
}

void main() {
    boolean windows = System.getProperty("os.name").startsWith("Windows");
    // Trên Windows, mvn là mvn.cmd nên cần chạy qua: cmd /c mvn -v
    String mvn = windows ? run("cmd", "/c", "mvn", "-v") : run("mvn", "-v");
    // … in báo cáo
}
`),
        warn('Trên Windows, <code>ProcessBuilder("mvn")</code> thường không tìm thấy lệnh vì <code>mvn</code> thật ra là <code>mvn.cmd</code>. Hãy chạy qua <code>cmd /c</code> như gợi ý, hoặc kiểm tra <code>os.name</code> để chọn cách gọi.'),
        h3('C. Dự án Maven hello'),
        ul([
          '<code>phase0-hello-maven/</code> là dự án Maven theo cấu trúc chuẩn (bài 2), Java 25, có <code>maven-jar-plugin</code> khai báo <code>mainClass</code>.',
          'Class <code>com.example.hello.App</code> nhận một tên qua tham số dòng lệnh và in lời chào; không có tham số thì in hướng dẫn sử dụng.',
          'Có Maven Wrapper; <code>./mvnw package</code> rồi <code>java -jar target/…jar Lan</code> in đúng.',
        ]),
        h3('D. Docker'),
        ul([
          'Chạy PostgreSQL bằng Docker (<code>docker run … postgres:17</code>), vào <code>psql</code>, chạy <code>SELECT version();</code> rồi dừng và xoá container.',
          'Viết <code>phase0-hello-maven/compose.yaml</code> (hoặc tại gốc repo) mô tả PostgreSQL để dùng lại ở giai đoạn 3; chạy <code>docker compose up -d</code> / <code>down</code> kiểm chứng.',
        ]),
        code(J`
# compose.yaml
services:
  postgres:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: dev           # chỉ để học trên máy cá nhân
      POSTGRES_DB: shop
    ports:
      - "5432:5432"
`, { lang: 'yaml' }),

        h('3. Cấu trúc đề xuất'),
        code(J`
java-spring-journey/
├── README.md
├── .gitignore
├── .editorconfig
├── phase0-doctor/
│   └── Doctor.java
└── phase0-hello-maven/
    ├── pom.xml
    ├── mvnw, mvnw.cmd, .mvn/
    ├── compose.yaml
    └── src/main/java/com/example/hello/App.java
`, { lang: 'text' }),

        h('4. Tiêu chí tự đánh giá'),
        ul([
          'Clone repo sang một thư mục khác, chạy <code>java phase0-doctor/Doctor.java</code> và <code>./mvnw package</code> trong <code>phase0-hello-maven</code>: cả hai chạy được mà không cần chỉnh gì.',
          'Doctor báo đúng khi bạn cố tình đổi <code>PATH</code> để mất <code>docker</code> (kiểm tra bằng cách đổi tên lệnh trong chương trình thành một lệnh không tồn tại).',
          'Không có file <code>target/</code>, <code>.idea/</code> hay khoá riêng nào trong lịch sử Git (<code>git log --stat</code> để kiểm tra).',
          'README đủ để người khác dựng và chạy dự án mà không phải hỏi bạn.',
          'Lịch sử Git đọc như một câu chuyện: ít nhất 4 commit nhỏ, thông điệp rõ ràng.',
        ]),
        h3('Mở rộng'),
        ul([
          'Cho Doctor in thêm: RAM tối đa của JVM (<code>Runtime.getRuntime().maxMemory()</code>), số nhân CPU, múi giờ mặc định, mã hoá mặc định.',
          'Xuất báo cáo ra file <code>doctor-report.md</code> bằng text block và <code>Files.writeString</code> (bài 5, 16).',
          'Thêm kiểm tra cổng 5432 đang mở hay không bằng <code>Socket</code> với timeout.',
          'Tạo GitHub Actions workflow chạy <code>./mvnw package</code> mỗi lần push (xem trước bài 66).',
        ]),
      ],
      summary: [
        'Bạn đã có repo nhật ký học, một chương trình Java chạy thật và đầy đủ công cụ để bắt đầu.',
        'Giữ lại repo này: mọi dự án cuối giai đoạn sau sẽ được thêm vào đó.',
        'Sẵn sàng cho <strong>Giai đoạn 1: Java core</strong>.',
      ],
      exercises: [],
      quiz: [],
    },

  });
})();
