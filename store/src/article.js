// The article the "whole page" store image translates (article.html, screenshot 2).
// In Vietnamese for every store language but Vietnamese, in English for the Vietnamese store page,
// like the pictures (pictures.js). Every block is one plain text, so it goes to the translator
// exactly as the page script sends it (overlay.js translatePage). store/gtrans.mjs translates
// blocks(ARTICLE[from]) in this order.
const ARTICLE = {
  vi: {
    site: 'Saigon Eats',
    nav: ['Địa điểm', 'Cẩm nang', 'Bản đồ'],
    title: 'Ăn sushi ở Sài Gòn: 5 điều nên biết',
    meta: 'Cẩm nang ẩm thực · 6 phút đọc',
    intro: 'Sài Gòn có hàng trăm quán sushi, từ quầy nhỏ trong hẻm đến nhà hàng sang trọng. Vậy làm sao để chọn đúng chỗ?',
    caption: 'Một phần sushi tổng hợp tại Kumo Sushi, Quận 1.',
    sections: [
      ['1. Đi vào buổi trưa', 'Nhiều quán giảm giá vào giờ trưa, và cá thường tươi nhất trong ngày. Nên đặt bàn trước, nhất là vào cuối tuần.'],
      ['2. Ngồi ở quầy', 'Ngồi trước mặt đầu bếp, bạn sẽ thấy từng miếng sushi được làm ra và có thể hỏi hôm nay món nào ngon nhất.'],
      ['3. Đừng chấm quá nhiều nước tương', 'Chỉ cần chấm nhẹ phần cá, không chấm phần cơm, để cơm không bị nát.'],
    ],
  },
  en: {
    site: 'Saigon Eats',
    nav: ['Places', 'Guides', 'Map'],
    title: 'Eating sushi in Saigon: 5 things to know',
    meta: 'Food guide · 6 min read',
    intro: 'Saigon has hundreds of sushi places, from tiny counters down an alley to fancy restaurants. So how do you pick the right one?',
    caption: 'A mixed sushi platter at Kumo Sushi, District 1.',
    sections: [
      ['1. Go at lunchtime', 'Many places have lunch deals, and the fish is usually at its freshest. Book a table ahead, especially at weekends.'],
      ['2. Sit at the counter', 'In front of the chef you see every piece being made, and you can ask what is best today.'],
      ['3. Go easy on the soy sauce', 'Dip only the fish, lightly, not the rice, so the rice doesn’t fall apart.'],
    ],
  },
};

// The blocks in page order, as the page script finds them.
const articleBlocks = (a) => [a.site, ...a.nav, a.title, a.meta, a.intro, a.caption, ...a.sections.flat()];

if (typeof module !== 'undefined') module.exports = { ARTICLE, articleBlocks };
