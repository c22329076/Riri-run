// 自動產生，請只編輯 questions.json 後執行 node tools/build.cjs
window.BANK_VERSION = "1.0.0";
window.SOURCES = {
  "A": {
    "name": "中壢地政事務所｜住址隱匿",
    "url": "https://www.zhongli-land.tycg.gov.tw/cp.aspx?n=22235"
  },
  "B": {
    "name": "中壢地政事務所｜地籍異動即時通",
    "url": "https://www.zhongli-land.tycg.gov.tw/cp.aspx?n=21644"
  },
  "C": {
    "name": "桃園市政府地政局｜合法土地使用",
    "url": "https://land.tycg.gov.tw/cp.aspx?n=4035"
  },
  "D": {
    "name": "桃園市政府地政局｜常用連結（非都市土地分區及用地查詢）",
    "url": "https://land.tycg.gov.tw/cp.aspx?n=4027"
  }
};
window.QUESTIONS = [
  {
    "id": "A01",
    "topic": "住址隱匿",
    "type": "ox",
    "question": "辦好住址隱匿後，第二類謄本就完全看不到我的住址了。",
    "missingSlots": [
      {
        "at": 8
      },
      {
        "at": 9
      },
      {
        "at": 10
      },
      {
        "at": 11
      },
      {
        "at": 12
      }
    ],
    "left": "○",
    "right": "×",
    "answer": "R",
    "why": "第二類謄本仍會顯示部分住址。這項服務可以減少完整住址外流的機會。",
    "source": "A"
  },
  {
    "id": "A02",
    "topic": "住址隱匿",
    "type": "choice",
    "question": "小花想讓第二類謄本少顯示一些住址資訊，該申請哪一項？",
    "missingSlots": [
      {
        "at": 16
      },
      {
        "at": 17
      }
    ],
    "left": "住址隱匿",
    "right": "地籍異動即時通",
    "answer": "L",
    "why": "住址隱匿可遮住第二類謄本上的部分住址。想收到特定登記案件的通知，才選地籍異動即時通。",
    "source": "A"
  },
  {
    "id": "A03",
    "topic": "住址隱匿",
    "type": "ox",
    "question": "名下有房子的自然人，可以上網申請住址隱匿。",
    "missingSlots": [
      {
        "at": 13
      }
    ],
    "left": "○",
    "right": "×",
    "answer": "L",
    "why": "符合資格的登記名義人可使用自然人憑證，透過內政部地政司數位櫃臺申請。",
    "source": "A"
  },
  {
    "id": "A04",
    "topic": "住址隱匿",
    "type": "choice",
    "question": "名下土地分在桃園市和新竹縣，臨櫃一次申請住址隱匿，申請書怎麼填？",
    "missingSlots": [
      {
        "at": 8
      },
      {
        "at": 12
      }
    ],
    "left": "合填一份",
    "right": "按縣市分填",
    "answer": "R",
    "why": "住址隱匿要按縣市分填申請書。受理地所查核後，可轉交其他縣市的地所辦理。",
    "source": "A"
  },
  {
    "id": "A05",
    "topic": "住址隱匿",
    "type": "ox",
    "question": "公司也能為登記在公司名下的土地申請住址隱匿。",
    "missingSlots": [
      {
        "at": 0
      },
      {
        "at": 1
      }
    ],
    "left": "○",
    "right": "×",
    "answer": "R",
    "why": "公司屬於非自然人，無法申請這項服務。權利人的管理人也不適用。",
    "source": "A"
  },
  {
    "id": "B01",
    "topic": "地籍異動即時通",
    "type": "choice",
    "question": "我沒賣房，卻收到買賣登記收件通知，第一步該怎麼做？",
    "missingSlots": [
      {
        "at": 6
      },
      {
        "at": 13
      }
    ],
    "left": "先等過戶完成",
    "right": "立即洽地所",
    "answer": "R",
    "why": "請自行查詢不動產所在地地政事務所的官方電話，儘速聯繫並核對案件。",
    "source": "B"
  },
  {
    "id": "B02",
    "topic": "地籍異動即時通",
    "type": "ox",
    "question": "賣方已申請地籍異動即時通，買賣登記在收件時就有通知。",
    "missingSlots": [
      {
        "at": 13
      }
    ],
    "left": "○",
    "right": "×",
    "answer": "L",
    "why": "買賣登記在收件、異動完成兩個階段，都會通知已申請服務的賣方。收到收件通知，不代表過戶已完成。",
    "source": "B"
  },
  {
    "id": "B03",
    "topic": "地籍異動即時通",
    "type": "choice",
    "question": "地籍異動即時通會透過哪種方式通知？",
    "missingSlots": [
      {
        "at": 6
      },
      {
        "at": 15
      }
    ],
    "left": "簡訊或電子郵件",
    "right": "只能寄掛號信",
    "answer": "L",
    "why": "可以用手機簡訊或電子郵件接收通知。聯絡資料有變動時，記得更新。",
    "source": "B"
  },
  {
    "id": "B04",
    "topic": "地籍異動即時通",
    "type": "ox",
    "question": "申請地籍異動即時通後，系統會自動擋下所有買賣登記。",
    "missingSlots": [
      {
        "at": 14
      },
      {
        "at": 15
      }
    ],
    "left": "○",
    "right": "×",
    "answer": "R",
    "why": "這項服務會發送通知，沒有自動攔阻登記的功能。發現可疑案件，請立即聯繫管轄地所。",
    "source": "B"
  },
  {
    "id": "B05",
    "topic": "地籍異動即時通",
    "type": "ox",
    "question": "申請地籍異動即時通和接收通知都免費。",
    "missingSlots": [
      {
        "at": 15
      },
      {
        "at": 16
      }
    ],
    "left": "○",
    "right": "×",
    "answer": "L",
    "why": "申請及接收通知均免費。可臨櫃、線上申請，或併土地登記案件辦理。",
    "source": "B"
  },
  {
    "id": "C01",
    "topic": "非都市土地使用",
    "type": "ox",
    "question": "只要土地是自己的，就能任意改成倉庫使用。",
    "missingSlots": [
      {
        "at": 15
      },
      {
        "at": 16
      }
    ],
    "left": "○",
    "right": "×",
    "answer": "R",
    "why": "自有土地仍受使用管制。動工前，先查分區、用地編定及擬作的用途能否申請。",
    "source": "C"
  },
  {
    "id": "C02",
    "topic": "非都市土地使用",
    "type": "choice",
    "question": "想查桃園某筆非都市土地的使用分區和編定，該看哪裡？",
    "missingSlots": [
      {
        "at": 14
      },
      {
        "at": 15
      }
    ],
    "left": "不動產資訊桃寶網",
    "right": "附近的售地廣告",
    "answer": "L",
    "why": "在桃園市不動產資訊桃寶網輸入地段、地號即可查詢。實際使用前，仍要確認用途及申請條件。",
    "source": "D"
  },
  {
    "id": "C03",
    "topic": "非都市土地使用",
    "type": "ox",
    "question": "非都市土地違規使用，除了罰鍰，還可能被要求恢復原狀。",
    "missingSlots": [
      {
        "at": 12
      },
      {
        "at": 13
      }
    ],
    "left": "○",
    "right": "×",
    "answer": "L",
    "why": "主管機關可依個案要求限期停止使用、變更使用，或拆除地上物恢復原狀。",
    "source": "C"
  },
  {
    "id": "C04",
    "topic": "非都市土地使用",
    "type": "choice",
    "question": "在農牧用地單純種菜，和興建農業設施，哪個通常可免申請容許使用？",
    "missingSlots": [
      {
        "at": 1
      },
      {
        "at": 2
      }
    ],
    "left": "興建農業設施",
    "right": "單純種菜",
    "answer": "R",
    "why": "農牧用地供一般農作使用通常可免申請容許使用。設置農業設施前，應先向農業主管機關確認規定。",
    "source": "C"
  },
  {
    "id": "C05",
    "topic": "非都市土地使用",
    "type": "choice",
    "question": "鄰居的農地有休閒農場設施，我也想設置，先做什麼？",
    "missingSlots": [
      {
        "at": 10
      },
      {
        "at": 11
      }
    ],
    "left": "先向主管機關確認",
    "right": "照鄰居的做法蓋",
    "answer": "L",
    "why": "每筆土地的條件可能不同。先確認使用限制及容許使用程序，取得應有許可後再施工。",
    "source": "C"
  }
];
