window.LibraryExercises = {
  "cases": [
    {
      "expected": [
        "A"
      ],
      "goal": "Быстро выберите A дважды. Один товар должен остаться одной строкой.",
      "id": "once",
      "steps": [
        "add",
        "add"
      ],
      "title": "Повторный ввод"
    },
    {
      "expected": [
        "A",
        "B"
      ],
      "goal": "Добавьте A и B. Удалите A и верните. Порядок должен сохраниться.",
      "id": "undo",
      "steps": [
        "add",
        "second",
        "delete",
        "undo"
      ],
      "title": "Удаление и возврат"
    },
    {
      "expected": [
        "A",
        "B"
      ],
      "goal": "Добавьте A и B. Покажите только A и сбросьте фильтр. Должны вернуться обе строки.",
      "id": "reset",
      "steps": [
        "add",
        "second",
        "filter",
        "clear"
      ],
      "title": "Сброс фильтра"
    }
  ],
  "invoice": {
    "computed": 1080,
    "difference": 100,
    "given": 1180,
    "items": [
      [
        3,
        240
      ],
      [
        2,
        180
      ]
    ]
  },
  "profiles": [
    {
      "bits": 4,
      "cards": [
        {
          "params": 8,
          "scenarios": [
            {
              "above": false,
              "gib": 3.725290298461914
            },
            {
              "above": false,
              "gib": 3.725290298461914
            },
            {
              "above": false,
              "gib": 3.725290298461914
            },
            {
              "above": false,
              "gib": 3.725290298461914
            },
            {
              "above": false,
              "gib": 3.725290298461914
            },
            {
              "above": false,
              "gib": 3.725290298461914
            },
            {
              "above": false,
              "gib": 3.725290298461914
            }
          ],
          "title": "Текст"
        },
        {
          "params": 27,
          "scenarios": [
            {
              "above": true,
              "gib": 12.57285475730896
            },
            {
              "above": true,
              "gib": 12.57285475730896
            },
            {
              "above": false,
              "gib": 12.57285475730896
            },
            {
              "above": false,
              "gib": 12.57285475730896
            },
            {
              "above": false,
              "gib": 12.57285475730896
            },
            {
              "above": false,
              "gib": 12.57285475730896
            },
            {
              "above": false,
              "gib": 12.57285475730896
            }
          ],
          "title": "Мультимодальный пример"
        },
        {
          "params": 35,
          "scenarios": [
            {
              "above": true,
              "gib": 16.298145055770874
            },
            {
              "above": true,
              "gib": 16.298145055770874
            },
            {
              "above": true,
              "gib": 16.298145055770874
            },
            {
              "above": false,
              "gib": 16.298145055770874
            },
            {
              "above": false,
              "gib": 16.298145055770874
            },
            {
              "above": false,
              "gib": 16.298145055770874
            },
            {
              "above": false,
              "gib": 16.298145055770874
            }
          ],
          "title": "Qwen4, оценка класса 35B"
        }
      ]
    },
    {
      "bits": 8,
      "cards": [
        {
          "params": 8,
          "scenarios": [
            {
              "above": false,
              "gib": 7.450580596923828
            },
            {
              "above": false,
              "gib": 7.450580596923828
            },
            {
              "above": false,
              "gib": 7.450580596923828
            },
            {
              "above": false,
              "gib": 7.450580596923828
            },
            {
              "above": false,
              "gib": 7.450580596923828
            },
            {
              "above": false,
              "gib": 7.450580596923828
            },
            {
              "above": false,
              "gib": 7.450580596923828
            }
          ],
          "title": "Текст"
        },
        {
          "params": 27,
          "scenarios": [
            {
              "above": true,
              "gib": 25.14570951461792
            },
            {
              "above": true,
              "gib": 25.14570951461792
            },
            {
              "above": true,
              "gib": 25.14570951461792
            },
            {
              "above": true,
              "gib": 25.14570951461792
            },
            {
              "above": false,
              "gib": 25.14570951461792
            },
            {
              "above": false,
              "gib": 25.14570951461792
            },
            {
              "above": false,
              "gib": 25.14570951461792
            }
          ],
          "title": "Мультимодальный пример"
        },
        {
          "params": 35,
          "scenarios": [
            {
              "above": true,
              "gib": 32.59629011154175
            },
            {
              "above": true,
              "gib": 32.59629011154175
            },
            {
              "above": true,
              "gib": 32.59629011154175
            },
            {
              "above": true,
              "gib": 32.59629011154175
            },
            {
              "above": true,
              "gib": 32.59629011154175
            },
            {
              "above": false,
              "gib": 32.59629011154175
            },
            {
              "above": false,
              "gib": 32.59629011154175
            }
          ],
          "title": "Qwen4, оценка класса 35B"
        }
      ]
    },
    {
      "bits": 16,
      "cards": [
        {
          "params": 8,
          "scenarios": [
            {
              "above": true,
              "gib": 14.901161193847656
            },
            {
              "above": true,
              "gib": 14.901161193847656
            },
            {
              "above": false,
              "gib": 14.901161193847656
            },
            {
              "above": false,
              "gib": 14.901161193847656
            },
            {
              "above": false,
              "gib": 14.901161193847656
            },
            {
              "above": false,
              "gib": 14.901161193847656
            },
            {
              "above": false,
              "gib": 14.901161193847656
            }
          ],
          "title": "Текст"
        },
        {
          "params": 27,
          "scenarios": [
            {
              "above": true,
              "gib": 50.29141902923584
            },
            {
              "above": true,
              "gib": 50.29141902923584
            },
            {
              "above": true,
              "gib": 50.29141902923584
            },
            {
              "above": true,
              "gib": 50.29141902923584
            },
            {
              "above": true,
              "gib": 50.29141902923584
            },
            {
              "above": true,
              "gib": 50.29141902923584
            },
            {
              "above": false,
              "gib": 50.29141902923584
            }
          ],
          "title": "Мультимодальный пример"
        },
        {
          "params": 35,
          "scenarios": [
            {
              "above": true,
              "gib": 65.1925802230835
            },
            {
              "above": true,
              "gib": 65.1925802230835
            },
            {
              "above": true,
              "gib": 65.1925802230835
            },
            {
              "above": true,
              "gib": 65.1925802230835
            },
            {
              "above": true,
              "gib": 65.1925802230835
            },
            {
              "above": true,
              "gib": 65.1925802230835
            },
            {
              "above": true,
              "gib": 65.1925802230835
            }
          ],
          "title": "Qwen4, оценка класса 35B"
        }
      ]
    }
  ],
  "ram": [
    8,
    12,
    16,
    24,
    32,
    48,
    64
  ]
};
