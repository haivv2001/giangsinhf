// ===== SỬA CHỮ Ở ĐÂY =====
const NOEL = {
  tieuDe: 'Đêm Giáng Sinh',
  moTa: 'Anh giấu vài kỷ niệm trong cánh đồng tuyết này. Em đi tìm cùng anh nhé?',
  nutBatDau: 'Bắt đầu',

  // Chữ trên từng tấm ảnh, theo đúng tên file trong thư mục anh/
  //   ten: dòng chữ in dưới ảnh   |   loi: câu hiện trên đầu nhân vật khi lại gần
  anh: {
    'ao-dai-cay-dao.jpg':  { ten: 'Bên cây đào ngày Tết', loi: 'Áo đỏ này hợp với Giáng sinh ghê!' },
    'ao-dai-san-vuon.jpg': { ten: 'Áo dài trong sân nhỏ', loi: 'Đứng đâu cũng thành khung hình đẹp.' },
    'dao-cong-co.png':     { ten: 'Dưới cổng cổ', loi: 'Vẫy tay chào anh đấy à?' },
    'minion-bong-bay.jpg': { ten: 'Cùng hội Minion', loi: 'Ai đáng yêu nhất hội nào? Em chứ ai!' },
    'san-gach-hoa.png':    { ten: 'Tối trên sân gạch hoa', loi: 'Tối hôm ấy em cười xinh lắm.' },
    'sinh-nhat-1.jpg':     { ten: 'Sinh nhật em', loi: 'Nụ cười này anh muốn giữ mãi.' },
    'sinh-nhat-2.jpg':     { ten: 'Bánh kem và điều ước', loi: 'Điều ước hôm đó là gì thế?' },
  },
  // Dùng cho ảnh mới chưa có chữ ở trên
  anhMacDinh: { ten: 'Một ngày có em', loi: 'Lại thêm một kỷ niệm nữa này.' },

  duAnh: 'Cây thông sáng hết rồi! Có hộp quà dưới gốc cây kìa.',

  thu: {
    tieuDe: 'Gửi em,',
    doan: [
      'Giáng sinh này anh không có tuyết thật, nên anh làm cho em cả một cánh đồng tuyết.',
      'Mỗi tấm ảnh em vừa đi qua thắp sáng một tầng của cây thông. Với anh, một năm có em cũng như thế: từng chút, từng chút một, rồi sáng bừng lên.',
      'Chúc em một mùa Giáng sinh ấm áp, luôn khoẻ, luôn cười. Có lạnh thì đã có anh nắm tay.',
    ],
    ky: 'Yêu em, anh',
    nut: 'Nắm tay anh nhé',
  },

  // Lời thoại sau khi trời sáng
  chaoSang: ['Anh đây rồi!', 'Giáng sinh an lành nhé, em yêu.', 'Mình lên mái nhà ngắm sao nhé?'],

  // Lời thoại ở ngôi nhà có thang
  maiNha: {
    goiY: 'Nhà kia có thang lên mái kìa!',       // lúc đi ngang ngôi nhà
    ngoi: 'Oa, nhiều sao quá!',                   // khi ngồi một mình
    cungAnh: 'Bầu trời này anh tặng em đấy.',     // khi hai người cùng ngồi
    saoBang: 'Mưa sao băng kìa! Ước gì đi nào.',
  },
};
