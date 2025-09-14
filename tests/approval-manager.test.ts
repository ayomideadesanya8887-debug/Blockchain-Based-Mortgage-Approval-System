import { describe, it, expect, beforeEach } from "vitest";
import { stringUtf8CV, uintCV, principalCV, buffCV, boolCV, optionalCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_APPLICATION_ID = 101;
const ERR_INVALID_LENDER = 102;
const ERR_INVALID_BORROWER = 103;
const ERR_INVALID_INCOME = 104;
const ERR_INVALID_CREDIT_SCORE = 105;
const ERR_APPLICATION_ALREADY_EXISTS = 106;
const ERR_APPLICATION_NOT_FOUND = 107;
const ERR_INVALID_LOAN_AMOUNT = 110;
const ERR_INVALID_INTEREST_RATE = 111;
const ERR_INVALID_LOAN_TERM = 115;
const ERR_INVALID_COLLATERAL = 116;
const ERR_INVALID_DOWN_PAYMENT = 117;
const ERR_INVALID_PROPERTY_VALUE = 118;
const ERR_INVALID_CURRENCY = 119;
const ERR_INVALID_STATUS = 120;
const ERR_INVALID_DOCUMENT_HASH = 121;
const ERR_INVALID_RISK_ASSESSMENT = 125;
const ERR_INVALID_REJECTION_REASON = 123;
const ERR_MAX_APPLICATIONS_EXCEEDED = 114;
const ERR_ORACLE_NOT_VERIFIED = 109;
const ERR_APPROVAL_NOT_ALLOWED = 112;

interface Application {
  borrower: string;
  lender: string | null;
  loanAmount: number;
  interestRate: number;
  loanTerm: number;
  collateral: number;
  downPayment: number;
  propertyValue: number;
  currency: string;
  status: string;
  timestamp: number;
  incomeVerified: boolean;
  creditVerified: boolean;
  documentHash: Uint8Array;
  riskScore: number;
}

interface ApprovalUpdate {
  updateStatus: string;
  updateLender: string;
  updateTimestamp: number;
  rejectionReason: string | null;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class ApprovalManagerMock {
  state: {
    nextApplicationId: number;
    maxApplications: number;
    approvalFee: number;
    oracleContract: string | null;
    applications: Map<number, Application>;
    approvalUpdates: Map<number, ApprovalUpdate>;
    applicationsByBorrower: Map<string, number>;
  } = {
    nextApplicationId: 0,
    maxApplications: 10000,
    approvalFee: 500,
    oracleContract: null,
    applications: new Map(),
    approvalUpdates: new Map(),
    applicationsByBorrower: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  oracles: Set<string> = new Set(["ST1TEST"]);
  stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextApplicationId: 0,
      maxApplications: 10000,
      approvalFee: 500,
      oracleContract: null,
      applications: new Map(),
      approvalUpdates: new Map(),
      applicationsByBorrower: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.oracles = new Set(["ST1TEST"]);
    this.stxTransfers = [];
  }

  setOracleContract(contractPrincipal: string): Result<boolean> {
    if (this.state.oracleContract !== null) {
      return { ok: false, value: false };
    }
    this.state.oracleContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setApprovalFee(newFee: number): Result<boolean> {
    if (!this.state.oracleContract) return { ok: false, value: false };
    this.state.approvalFee = newFee;
    return { ok: true, value: true };
  }

  submitApplication(
    borrower: string,
    loanAmount: number,
    interestRate: number,
    loanTerm: number,
    collateral: number,
    downPayment: number,
    propertyValue: number,
    currency: string,
    documentHash: Uint8Array,
    riskScore: number
  ): Result<number> {
    if (this.state.nextApplicationId >= this.state.maxApplications) return { ok: false, value: ERR_MAX_APPLICATIONS_EXCEEDED };
    if (borrower === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_INVALID_BORROWER };
    if (loanAmount <= 0) return { ok: false, value: ERR_INVALID_LOAN_AMOUNT };
    if (interestRate > 15) return { ok: false, value: ERR_INVALID_INTEREST_RATE };
    if (loanTerm < 12 || loanTerm > 360) return { ok: false, value: ERR_INVALID_LOAN_TERM };
    if (collateral < 0) return { ok: false, value: ERR_INVALID_COLLATERAL };
    if (downPayment <= 0) return { ok: false, value: ERR_INVALID_DOWN_PAYMENT };
    if (propertyValue <= 0) return { ok: false, value: ERR_INVALID_PROPERTY_VALUE };
    if (!["STX", "USD", "BTC"].includes(currency)) return { ok: false, value: ERR_INVALID_CURRENCY };
    if (documentHash.length <= 0) return { ok: false, value: ERR_INVALID_DOCUMENT_HASH };
    if (riskScore > 100) return { ok: false, value: ERR_INVALID_RISK_ASSESSMENT };
    if (this.state.applicationsByBorrower.has(borrower)) return { ok: false, value: ERR_APPLICATION_ALREADY_EXISTS };
    if (!this.state.oracleContract) return { ok: false, value: ERR_ORACLE_NOT_VERIFIED };

    this.stxTransfers.push({ amount: this.state.approvalFee, from: this.caller, to: this.state.oracleContract });

    const id = this.state.nextApplicationId;
    const app: Application = {
      borrower,
      lender: null,
      loanAmount,
      interestRate,
      loanTerm,
      collateral,
      downPayment,
      propertyValue,
      currency,
      status: "pending",
      timestamp: this.blockHeight,
      incomeVerified: false,
      creditVerified: false,
      documentHash,
      riskScore,
    };
    this.state.applications.set(id, app);
    this.state.applicationsByBorrower.set(borrower, id);
    this.state.nextApplicationId++;
    return { ok: true, value: id };
  }

  getApplication(id: number): Application | null {
    return this.state.applications.get(id) || null;
  }

  approveApplication(id: number, lender: string, incomeVerified: boolean, creditVerified: boolean): Result<boolean> {
    const app = this.state.applications.get(id);
    if (!app) return { ok: false, value: false };
    if (app.lender !== null) return { ok: false, value: false };
    if (lender === "SP000000000000000000002Q6VF78") return { ok: false, value: false };
    if (!incomeVerified) return { ok: false, value: false };
    if (!creditVerified) return { ok: false, value: false };

    const updated: Application = {
      ...app,
      lender,
      status: "approved",
      timestamp: this.blockHeight,
      incomeVerified,
      creditVerified,
    };
    this.state.applications.set(id, updated);
    this.state.approvalUpdates.set(id, {
      updateStatus: "approved",
      updateLender: lender,
      updateTimestamp: this.blockHeight,
      rejectionReason: null,
    });
    return { ok: true, value: true };
  }

  rejectApplication(id: number, lender: string, reason: string): Result<boolean> {
    const app = this.state.applications.get(id);
    if (!app) return { ok: false, value: false };
    if (app.lender !== null) return { ok: false, value: false };
    if (lender === "SP000000000000000000002Q6VF78") return { ok: false, value: false };
    if (reason.length > 200) return { ok: false, value: false };

    const updated: Application = {
      ...app,
      lender,
      status: "rejected",
      timestamp: this.blockHeight,
    };
    this.state.applications.set(id, updated);
    this.state.approvalUpdates.set(id, {
      updateStatus: "rejected",
      updateLender: lender,
      updateTimestamp: this.blockHeight,
      rejectionReason: reason,
    });
    return { ok: true, value: true };
  }

  getApplicationCount(): Result<number> {
    return { ok: true, value: this.state.nextApplicationId };
  }

  checkApplicationExistence(borrower: string): Result<boolean> {
    return { ok: true, value: this.state.applicationsByBorrower.has(borrower) };
  }
}

describe("ApprovalManager", () => {
  let contract: ApprovalManagerMock;

  beforeEach(() => {
    contract = new ApprovalManagerMock();
    contract.reset();
  });

  it("submits an application successfully", () => {
    contract.setOracleContract("ST2TEST");
    const hash = new Uint8Array([1, 2, 3]);
    const result = contract.submitApplication(
      "ST3BORROWER",
      100000,
      5,
      360,
      20000,
      20000,
      120000,
      "USD",
      hash,
      75
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);

    const app = contract.getApplication(0);
    expect(app?.borrower).toBe("ST3BORROWER");
    expect(app?.loanAmount).toBe(100000);
    expect(app?.interestRate).toBe(5);
    expect(app?.loanTerm).toBe(360);
    expect(app?.collateral).toBe(20000);
    expect(app?.downPayment).toBe(20000);
    expect(app?.propertyValue).toBe(120000);
    expect(app?.currency).toBe("USD");
    expect(app?.status).toBe("pending");
    expect(app?.incomeVerified).toBe(false);
    expect(app?.creditVerified).toBe(false);
    expect(app?.documentHash).toEqual(hash);
    expect(app?.riskScore).toBe(75);
    expect(contract.stxTransfers).toEqual([{ amount: 500, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects duplicate applications for borrower", () => {
    contract.setOracleContract("ST2TEST");
    const hash = new Uint8Array([1, 2, 3]);
    contract.submitApplication(
      "ST3BORROWER",
      100000,
      5,
      360,
      20000,
      20000,
      120000,
      "USD",
      hash,
      75
    );
    const result = contract.submitApplication(
      "ST3BORROWER",
      150000,
      6,
      240,
      30000,
      30000,
      180000,
      "STX",
      hash,
      80
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_APPLICATION_ALREADY_EXISTS);
  });

  it("rejects submission without oracle contract", () => {
    const hash = new Uint8Array([1, 2, 3]);
    const result = contract.submitApplication(
      "ST3BORROWER",
      100000,
      5,
      360,
      20000,
      20000,
      120000,
      "USD",
      hash,
      75
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ORACLE_NOT_VERIFIED);
  });

  it("rejects invalid loan amount", () => {
    contract.setOracleContract("ST2TEST");
    const hash = new Uint8Array([1, 2, 3]);
    const result = contract.submitApplication(
      "ST3BORROWER",
      0,
      5,
      360,
      20000,
      20000,
      120000,
      "USD",
      hash,
      75
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_LOAN_AMOUNT);
  });

  it("rejects invalid interest rate", () => {
    contract.setOracleContract("ST2TEST");
    const hash = new Uint8Array([1, 2, 3]);
    const result = contract.submitApplication(
      "ST3BORROWER",
      100000,
      16,
      360,
      20000,
      20000,
      120000,
      "USD",
      hash,
      75
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_INTEREST_RATE);
  });

  it("approves an application successfully", () => {
    contract.setOracleContract("ST2TEST");
    const hash = new Uint8Array([1, 2, 3]);
    contract.submitApplication(
      "ST3BORROWER",
      100000,
      5,
      360,
      20000,
      20000,
      120000,
      "USD",
      hash,
      75
    );
    const result = contract.approveApplication(0, "ST4LENDER", true, true);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const app = contract.getApplication(0);
    expect(app?.lender).toBe("ST4LENDER");
    expect(app?.status).toBe("approved");
    expect(app?.incomeVerified).toBe(true);
    expect(app?.creditVerified).toBe(true);
    const update = contract.state.approvalUpdates.get(0);
    expect(update?.updateStatus).toBe("approved");
    expect(update?.updateLender).toBe("ST4LENDER");
    expect(update?.rejectionReason).toBe(null);
  });

  it("rejects approval for non-existent application", () => {
    contract.setOracleContract("ST2TEST");
    const result = contract.approveApplication(99, "ST4LENDER", true, true);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects approval if already processed", () => {
    contract.setOracleContract("ST2TEST");
    const hash = new Uint8Array([1, 2, 3]);
    contract.submitApplication(
      "ST3BORROWER",
      100000,
      5,
      360,
      20000,
      20000,
      120000,
      "USD",
      hash,
      75
    );
    contract.approveApplication(0, "ST4LENDER", true, true);
    const result = contract.approveApplication(0, "ST5ANOTHER", true, true);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects an application successfully", () => {
    contract.setOracleContract("ST2TEST");
    const hash = new Uint8Array([1, 2, 3]);
    contract.submitApplication(
      "ST3BORROWER",
      100000,
      5,
      360,
      20000,
      20000,
      120000,
      "USD",
      hash,
      75
    );
    const result = contract.rejectApplication(0, "ST4LENDER", "Insufficient credit");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const app = contract.getApplication(0);
    expect(app?.lender).toBe("ST4LENDER");
    expect(app?.status).toBe("rejected");
    const update = contract.state.approvalUpdates.get(0);
    expect(update?.updateStatus).toBe("rejected");
    expect(update?.updateLender).toBe("ST4LENDER");
    expect(update?.rejectionReason).toBe("Insufficient credit");
  });

  it("sets approval fee successfully", () => {
    contract.setOracleContract("ST2TEST");
    const result = contract.setApprovalFee(1000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.approvalFee).toBe(1000);
    const hash = new Uint8Array([1, 2, 3]);
    contract.submitApplication(
      "ST3BORROWER",
      100000,
      5,
      360,
      20000,
      20000,
      120000,
      "USD",
      hash,
      75
    );
    expect(contract.stxTransfers).toEqual([{ amount: 1000, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects approval fee change without oracle", () => {
    const result = contract.setApprovalFee(1000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("returns correct application count", () => {
    contract.setOracleContract("ST2TEST");
    const hash = new Uint8Array([1, 2, 3]);
    contract.submitApplication(
      "ST3BORROWER1",
      100000,
      5,
      360,
      20000,
      20000,
      120000,
      "USD",
      hash,
      75
    );
    contract.submitApplication(
      "ST3BORROWER2",
      150000,
      6,
      240,
      30000,
      30000,
      180000,
      "STX",
      hash,
      80
    );
    const result = contract.getApplicationCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("checks application existence correctly", () => {
    contract.setOracleContract("ST2TEST");
    const hash = new Uint8Array([1, 2, 3]);
    contract.submitApplication(
      "ST3BORROWER",
      100000,
      5,
      360,
      20000,
      20000,
      120000,
      "USD",
      hash,
      75
    );
    const result = contract.checkApplicationExistence("ST3BORROWER");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const result2 = contract.checkApplicationExistence("STNONEXISTENT");
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("rejects submission with invalid currency", () => {
    contract.setOracleContract("ST2TEST");
    const hash = new Uint8Array([1, 2, 3]);
    const result = contract.submitApplication(
      "ST3BORROWER",
      100000,
      5,
      360,
      20000,
      20000,
      120000,
      "EUR",
      hash,
      75
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_CURRENCY);
  });

  it("rejects submission with max applications exceeded", () => {
    contract.setOracleContract("ST2TEST");
    contract.state.maxApplications = 1;
    const hash = new Uint8Array([1, 2, 3]);
    contract.submitApplication(
      "ST3BORROWER1",
      100000,
      5,
      360,
      20000,
      20000,
      120000,
      "USD",
      hash,
      75
    );
    const result = contract.submitApplication(
      "ST3BORROWER2",
      150000,
      6,
      240,
      30000,
      30000,
      180000,
      "STX",
      hash,
      80
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_APPLICATIONS_EXCEEDED);
  });

  it("sets oracle contract successfully", () => {
    const result = contract.setOracleContract("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.oracleContract).toBe("ST2TEST");
  });
});