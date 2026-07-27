import { parseVoiceInputLocal } from './nlpRules';

interface TestCase {
  text: string;
  expectedIntent: string;
  expectedItem?: string;
  expectedAmount?: number;
  expectedQuantity?: number;
  expectedCustomer?: string;
}

const testCases: TestCase[] = [
  // English Cases
  {
    text: "I sold 3 bags of rice for 9000 naira today",
    expectedIntent: "sale",
    expectedItem: "rice",
    expectedAmount: 9000,
    expectedQuantity: 3
  },
  {
    text: "Added 50 bars of soap to inventory at 4500",
    expectedIntent: "inventory",
    expectedItem: "soap",
    expectedAmount: 4500,
    expectedQuantity: 50
  },
  {
    text: "Musa owes me nine thousand naira for rice",
    expectedIntent: "debt",
    expectedItem: "rice",
    expectedAmount: 9000,
    expectedCustomer: "Musa"
  },
  // Pidgin Cases
  {
    text: "I sell 2 tin beans 6000 naira",
    expectedIntent: "sale",
    expectedItem: "beans",
    expectedAmount: 6000,
    expectedQuantity: 2
  },
  {
    text: "Give am 5 bread for 2500 naira credit",
    expectedIntent: "debt",
    expectedItem: "bread",
    expectedAmount: 2500,
    expectedQuantity: 5
  },
  // Yoruba Cases
  {
    text: "Mo ta rice meta fun 9000 naira",
    expectedIntent: "sale",
    expectedItem: "rice",
    expectedAmount: 9000,
    expectedQuantity: 3
  },
  {
    text: "Gbese Ade 5000 naira",
    expectedIntent: "debt",
    expectedAmount: 5000,
    expectedCustomer: "Ade"
  },
  // Hausa Cases
  {
    text: "Na sayar da shinkafa uku dubu tara",
    expectedIntent: "sale",
    expectedItem: "rice",
    expectedAmount: 9000,
    expectedQuantity: 3
  },
  {
    text: "Bashi Aminu five thousand naira",
    expectedIntent: "debt",
    expectedAmount: 5000,
    expectedCustomer: "Aminu"
  },
  // Igbo Cases
  {
    text: "E rere m osikapa ato puku itolu",
    expectedIntent: "sale",
    expectedItem: "rice",
    expectedAmount: 9000,
    expectedQuantity: 3
  },
  {
    text: "Ugwo Emeka puku ise",
    expectedIntent: "debt",
    expectedAmount: 5000,
    expectedCustomer: "Emeka"
  }
];

function runTests() {
  console.log('🤖 Running OyaREcord Local NLP Parser Test Cases...\n');
  let passed = 0;

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const result = parseVoiceInputLocal(tc.text);
    
    let isOk = true;
    const errors: string[] = [];

    if (result.intent !== tc.expectedIntent) {
      isOk = false;
      errors.push(`Expected Intent "${tc.expectedIntent}", got "${result.intent}"`);
    }
    if (tc.expectedItem && result.data.item !== tc.expectedItem) {
      isOk = false;
      errors.push(`Expected Item "${tc.expectedItem}", got "${result.data.item}"`);
    }
    if (tc.expectedAmount !== undefined && result.data.amount !== tc.expectedAmount) {
      isOk = false;
      errors.push(`Expected Amount ${tc.expectedAmount}, got ${result.data.amount}`);
    }
    if (tc.expectedQuantity !== undefined && result.data.quantity !== tc.expectedQuantity) {
      isOk = false;
      errors.push(`Expected Quantity ${tc.expectedQuantity}, got ${result.data.quantity}`);
    }
    if (tc.expectedCustomer && result.data.customer_name !== tc.expectedCustomer) {
      isOk = false;
      errors.push(`Expected Customer "${tc.expectedCustomer}", got "${result.data.customer_name}"`);
    }

    if (isOk) {
      console.log(`✅ TEST ${i + 1} PASSED: "${tc.text}"`);
      passed++;
    } else {
      console.log(`❌ TEST ${i + 1} FAILED: "${tc.text}"`);
      for (const err of errors) {
        console.log(`   └─> ${err}`);
      }
    }
  }

  console.log(`\n📊 RESULTS: ${passed}/${testCases.length} tests passed.`);
  if (passed === testCases.length) {
    console.log('🎉 NLP Parser is fully validated and production-ready!');
    process.exit(0);
  } else {
    console.log('⚠️ Some test cases failed. Please inspect parsing rules.');
    process.exit(1);
  }
}

runTests();
