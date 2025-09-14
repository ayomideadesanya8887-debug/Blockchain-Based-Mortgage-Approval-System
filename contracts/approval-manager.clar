(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-APPLICATION-ID u101)
(define-constant ERR-INVALID-LENDER u102)
(define-constant ERR-INVALID-BORROWER u103)
(define-constant ERR-INVALID-INCOME u104)
(define-constant ERR-INVALID-CREDIT-SCORE u105)
(define-constant ERR-APPLICATION-ALREADY-EXISTS u106)
(define-constant ERR-APPLICATION-NOT-FOUND u107)
(define-constant ERR-INVALID-TIMESTAMP u108)
(define-constant ERR-ORACLE-NOT-VERIFIED u109)
(define-constant ERR-INVALID-LOAN-AMOUNT u110)
(define-constant ERR-INVALID-INTEREST-RATE u111)
(define-constant ERR-APPROVAL-NOT-ALLOWED u112)
(define-constant ERR-INVALID-UPDATE-STATUS u113)
(define-constant ERR-MAX-APPLICATIONS-EXCEEDED u114)
(define-constant ERR-INVALID-LOAN-TERM u115)
(define-constant ERR-INVALID-COLLATERAL u116)
(define-constant ERR-INVALID-DOWN-PAYMENT u117)
(define-constant ERR-INVALID-PROPERTY-VALUE u118)
(define-constant ERR-INVALID-CURRENCY u119)
(define-constant ERR-INVALID-STATUS u120)
(define-constant ERR-INVALID-DOCUMENT-HASH u121)
(define-constant ERR-INVALID-VERIFICATION u122)
(define-constant ERR-INVALID-REJECTION-REASON u123)
(define-constant ERR-INVALID-APPROVAL-THRESHOLD u124)
(define-constant ERR-INVALID-RISK-ASSESSMENT u125)

(define-data-var next-application-id uint u0)
(define-data-var max-applications uint u10000)
(define-data-var approval-fee uint u500)
(define-data-var oracle-contract (optional principal) none)

(define-map applications
  uint
  {
    borrower: principal,
    lender: (optional principal),
    loan-amount: uint,
    interest-rate: uint,
    loan-term: uint,
    collateral: uint,
    down-payment: uint,
    property-value: uint,
    currency: (string-utf8 20),
    status: (string-utf8 20),
    timestamp: uint,
    income-verified: bool,
    credit-verified: bool,
    document-hash: (buff 32),
    risk-score: uint
  }
)

(define-map applications-by-borrower
  principal
  uint)

(define-map approval-updates
  uint
  {
    update-status: (string-utf8 20),
    update-lender: principal,
    update-timestamp: uint,
    rejection-reason: (optional (string-utf8 200))
  }
)

(define-read-only (get-application (id uint))
  (map-get? applications id)
)

(define-read-only (get-approval-updates (id uint))
  (map-get? approval-updates id)
)

(define-read-only (is-application-registered (borrower principal))
  (is-some (map-get? applications-by-borrower borrower))
)

(define-private (validate-application-id (id uint))
  (if (> id u0)
      (ok true)
      (err ERR-INVALID-APPLICATION-ID))
)

(define-private (validate-lender (lender principal))
  (if (not (is-eq lender 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-INVALID-LENDER))
)

(define-private (validate-borrower (borrower principal))
  (if (not (is-eq borrower 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-INVALID-BORROWER))
)

(define-private (validate-income (income bool))
  (if income
      (ok true)
      (err ERR-INVALID-INCOME))
)

(define-private (validate-credit-score (credit bool))
  (if credit
      (ok true)
      (err ERR-INVALID-CREDIT-SCORE))
)

(define-private (validate-loan-amount (amount uint))
  (if (> amount u0)
      (ok true)
      (err ERR-INVALID-LOAN-AMOUNT))
)

(define-private (validate-interest-rate (rate uint))
  (if (<= rate u15)
      (ok true)
      (err ERR-INVALID-INTEREST-RATE))
)

(define-private (validate-loan-term (term uint))
  (if (and (>= term u12) (<= term u360))
      (ok true)
      (err ERR-INVALID-LOAN-TERM))
)

(define-private (validate-collateral (coll uint))
  (if (>= coll u0)
      (ok true)
      (err ERR-INVALID-COLLATERAL))
)

(define-private (validate-down-payment (down uint))
  (if (> down u0)
      (ok true)
      (err ERR-INVALID-DOWN-PAYMENT))
)

(define-private (validate-property-value (value uint))
  (if (> value u0)
      (ok true)
      (err ERR-INVALID-PROPERTY-VALUE))
)

(define-private (validate-currency (cur (string-utf8 20)))
  (if (or (is-eq cur "STX") (is-eq cur "USD") (is-eq cur "BTC"))
      (ok true)
      (err ERR-INVALID-CURRENCY))
)

(define-private (validate-status (stat (string-utf8 20)))
  (if (or (is-eq stat "pending") (is-eq stat "approved") (is-eq stat "rejected"))
      (ok true)
      (err ERR-INVALID-STATUS))
)

(define-private (validate-document-hash (hash (buff 32)))
  (if (> (len hash) u0)
      (ok true)
      (err ERR-INVALID-DOCUMENT-HASH))
)

(define-private (validate-risk-score (score uint))
  (if (<= score u100)
      (ok true)
      (err ERR-INVALID-RISK-ASSESSMENT))
)

(define-private (validate-rejection-reason (reason (string-utf8 200)))
  (if (<= (len reason) u200)
      (ok true)
      (err ERR-INVALID-REJECTION-REASON))
)

(define-public (set-oracle-contract (contract-principal principal))
  (begin
    (asserts! (is-none (var-get oracle-contract)) (err ERR-ORACLE-NOT-VERIFIED))
    (var-set oracle-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-applications (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-MAX-APPLICATIONS-EXCEEDED))
    (asserts! (is-some (var-get oracle-contract)) (err ERR-ORACLE-NOT-VERIFIED))
    (var-set max-applications new-max)
    (ok true)
  )
)

(define-public (set-approval-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID-UPDATE-STATUS))
    (asserts! (is-some (var-get oracle-contract)) (err ERR-ORACLE-NOT-VERIFIED))
    (var-set approval-fee new-fee)
    (ok true)
  )
)

(define-public (submit-application
  (borrower principal)
  (loan-amount uint)
  (interest-rate uint)
  (loan-term uint)
  (collateral uint)
  (down-payment uint)
  (property-value uint)
  (currency (string-utf8 20))
  (document-hash (buff 32))
  (risk-score uint)
)
  (let (
        (next-id (var-get next-application-id))
        (current-max (var-get max-applications))
        (oracle (var-get oracle-contract))
      )
    (asserts! (< next-id current-max) (err ERR-MAX-APPLICATIONS-EXCEEDED))
    (try! (validate-borrower borrower))
    (try! (validate-loan-amount loan-amount))
    (try! (validate-interest-rate interest-rate))
    (try! (validate-loan-term loan-term))
    (try! (validate-collateral collateral))
    (try! (validate-down-payment down-payment))
    (try! (validate-property-value property-value))
    (try! (validate-currency currency))
    (try! (validate-document-hash document-hash))
    (try! (validate-risk-score risk-score))
    (asserts! (is-none (map-get? applications-by-borrower borrower)) (err ERR-APPLICATION-ALREADY-EXISTS))
    (let ((oracle-recipient (unwrap! oracle (err ERR-ORACLE-NOT-VERIFIED))))
      (try! (stx-transfer? (var-get approval-fee) tx-sender oracle-recipient))
    )
    (map-set applications next-id
      {
        borrower: borrower,
        lender: none,
        loan-amount: loan-amount,
        interest-rate: interest-rate,
        loan-term: loan-term,
        collateral: collateral,
        down-payment: down-payment,
        property-value: property-value,
        currency: currency,
        status: "pending",
        timestamp: block-height,
        income-verified: false,
        credit-verified: false,
        document-hash: document-hash,
        risk-score: risk-score
      }
    )
    (map-set applications-by-borrower borrower next-id)
    (var-set next-application-id (+ next-id u1))
    (print { event: "application-submitted", id: next-id })
    (ok next-id)
  )
)

(define-public (approve-application
  (app-id uint)
  (lender principal)
  (income-verified bool)
  (credit-verified bool)
)
  (let ((app (map-get? applications app-id)))
    (match app
      a
        (begin
          (asserts! (is-none (get lender a)) (err ERR-APPROVAL-NOT-ALLOWED))
          (try! (validate-lender lender))
          (try! (validate-income income-verified))
          (try! (validate-credit-score credit-verified))
          (map-set applications app-id
            {
              borrower: (get borrower a),
              lender: (some lender),
              loan-amount: (get loan-amount a),
              interest-rate: (get interest-rate a),
              loan-term: (get loan-term a),
              collateral: (get collateral a),
              down-payment: (get down-payment a),
              property-value: (get property-value a),
              currency: (get currency a),
              status: "approved",
              timestamp: block-height,
              income-verified: income-verified,
              credit-verified: credit-verified,
              document-hash: (get document-hash a),
              risk-score: (get risk-score a)
            }
          )
          (map-set approval-updates app-id
            {
              update-status: "approved",
              update-lender: lender,
              update-timestamp: block-height,
              rejection-reason: none
            }
          )
          (print { event: "application-approved", id: app-id })
          (ok true)
        )
      (err ERR-APPLICATION-NOT-FOUND)
    )
  )
)

(define-public (reject-application
  (app-id uint)
  (lender principal)
  (reason (string-utf8 200))
)
  (let ((app (map-get? applications app-id)))
    (match app
      a
        (begin
          (asserts! (is-none (get lender a)) (err ERR-APPROVAL-NOT-ALLOWED))
          (try! (validate-lender lender))
          (try! (validate-rejection-reason reason))
          (map-set applications app-id
            {
              borrower: (get borrower a),
              lender: (some lender),
              loan-amount: (get loan-amount a),
              interest-rate: (get interest-rate a),
              loan-term: (get loan-term a),
              collateral: (get collateral a),
              down-payment: (get down-payment a),
              property-value: (get property-value a),
              currency: (get currency a),
              status: "rejected",
              timestamp: block-height,
              income-verified: (get income-verified a),
              credit-verified: (get credit-verified a),
              document-hash: (get document-hash a),
              risk-score: (get risk-score a)
            }
          )
          (map-set approval-updates app-id
            {
              update-status: "rejected",
              update-lender: lender,
              update-timestamp: block-height,
              rejection-reason: (some reason)
            }
          )
          (print { event: "application-rejected", id: app-id })
          (ok true)
        )
      (err ERR-APPLICATION-NOT-FOUND)
    )
  )
)

(define-public (get-application-count)
  (ok (var-get next-application-id))
)

(define-public (check-application-existence (borrower principal))
  (ok (is-application-registered borrower))
)