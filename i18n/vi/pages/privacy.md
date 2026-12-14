# Quyền riêng tư

{{stats_status}}

Trang này mô tả các thống kê ẩn danh, tùy chọn mà trang web này có thể thu thập, và mọi thứ trang web lưu trong trình duyệt của quý vị. Trang web không đặt cookie, không tải bất cứ thứ gì từ các trang web khác và không dùng công cụ phân tích của bên thứ ba.

## Tắt thống kê

{{stats_toggle}}

Tín hiệu Global Privacy Control và Do Not Track của trình duyệt quý vị được tự động tôn trọng: khi một trong hai được bật, sẽ không có gì được gửi đi. Thiết lập hiện tại cho thông báo: {{consent_mode}}.

## Những gì được thu thập

Khi thống kê được bật, mỗi lượt xem trang hoặc lần nhấp vào một thành phần trong danh sách sẽ gửi một bản ghi nhỏ đến bộ thu thập riêng của dự án. Một bản ghi chỉ chứa các trường sau:

| Trường | Nội dung |
|---|---|
| v | Số phiên bản của định dạng bản ghi |
| n | Tên sự kiện: lượt xem trang, chọn ngôn ngữ, nút lịch, nhấp vào liên kết chính thức hoặc liên kết nguồn, phần đã xem |
| sid | Một số phiên ngẫu nhiên được tạo trong thẻ trình duyệt này và bị xóa khi đóng thẻ |
| seq | Vị trí của sự kiện trong phiên đó (0, 1, 2, v.v.) |
| lang | Ngôn ngữ của trang |
| bl | Ngôn ngữ chính được đặt trong trình duyệt của quý vị, chẳng hạn "zh" hoặc "es" |
| dc | Nhóm kích thước màn hình: nhỏ, vừa hoặc lớn |
| ref | Tên miền của trang web đã dẫn đến đây, không có địa chỉ trang, hoặc "internal" |
| p | Loại trang, mã khu vực tài phán, mã phần, nút lịch hoặc loại liên kết được chọn; với liên kết đến một nguồn được trích dẫn, mã của nguồn đó trên trang (ví dụ "el-s4"); với việc đổi ngôn ngữ, ngôn ngữ trước đó, ngôn ngữ mới và cách chọn (menu ngôn ngữ, cài đặt ngôn ngữ của trình duyệt hoặc lựa chọn đã lưu trước đó) |

Bộ thu thập cũng ghi lại quốc gia, tiểu bang và thành phố mà nhà cung cấp mạng của quý vị gắn với yêu cầu, cùng thời gian được làm tròn xuống đến giờ.

## Những gì không được thu thập

- Địa chỉ IP, mã bưu chính hoặc vị trí chính xác
- Tên, địa chỉ email hoặc bất cứ điều gì quý vị nhập, kể cả văn bản trong hộp lọc ở trang các địa phương
- Địa chỉ của các trang mà quý vị truy cập
- Bất kỳ mã định danh nào tồn tại lâu hơn một thẻ trình duyệt hoặc liên kết lần truy cập này với lần truy cập khác
- Cookie dưới bất kỳ hình thức nào

## Lý do

Thống kê giúp duy trì hoạt động của trang web và cho biết người đọc dùng thông tin nào, để có thể cải thiện. Các kết quả tổng hợp, đã loại bỏ thông tin nhận dạng cũng có thể được dùng cho nghiên cứu học thuật.

## Dữ liệu được giữ bao lâu

Các bản ghi bị xóa sau {{retention_months}} tháng.

## Ai có thể xem dữ liệu

Những người bảo trì trang web và các nhà nghiên cứu có công trình đã được hội đồng thẩm định thể chế (institutional review board) chấp thuận có thể xem bảng bản ghi. Cloudflare xử lý các yêu cầu với tư cách nhà cung cấp hạ tầng. Mọi bảng được công bố đều để trống các ô có ít hơn {{min_cell}} phiên, và các số phiên được xóa hoặc thay thế trước khi dữ liệu được chia sẻ với các cộng tác viên.

## Những gì trang web này lưu trong trình duyệt của quý vị

- **lang_pref** (bộ nhớ cục bộ): ngôn ngữ quý vị đã chọn trong menu ngôn ngữ
- **stats_optout** (bộ nhớ cục bộ): được đặt khi quý vị tắt thống kê
- **stats_optin** (bộ nhớ cục bộ): được đặt khi quý vị cho phép thống kê, nếu trang web hỏi trước
- **stats_notice_seen** (bộ nhớ cục bộ): được đặt khi quý vị đóng thông báo về thống kê
- **sid** và **seq** (bộ nhớ phiên): số phiên và bộ đếm sự kiện được mô tả ở trên, bị xóa khi đóng thẻ

## Lưu trữ

Trang web được lưu trữ trên GitHub Pages. GitHub xử lý nhật ký máy chủ cho các mục đích riêng của họ theo [Tuyên bố Quyền riêng tư Chung của GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Những người bảo trì trang web này không có quyền truy cập vào các nhật ký đó.

Các đăng ký theo dõi lịch lấy một tệp từ cùng máy chủ. Địa chỉ của nguồn cấp là như nhau cho mọi người và không chứa thông tin cá nhân. Các liên kết đến trang web khác được mở mà không gửi địa chỉ của trang mà quý vị đến từ đó.
