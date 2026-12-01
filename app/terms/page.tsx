import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms — PHYSI",
  description:
    "Terms of use for PHYSI: an advisory, unofficial campus feed. $PHY is experimental campus credit with no cash value. Not official university communication.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-[640px] px-4 py-10 sm:px-6 lg:px-8 pb-24">
      <p className="kicker text-ink/60">terms of use</p>
      <h1 className="mt-2 font-display text-3xl sm:text-4xl font-black tracking-tight">PHYSI Terms.</h1>
      <p className="mt-4 text-[15px] leading-7 text-ink/70">
        PHYSI is a student-powered advisory feed for campus timetable changes. It is <strong>not official university
        communication</strong> and is not run by, endorsed by, or affiliated with any school or institution. No school
        name is used anywhere in the product.
      </p>

      <section className="mt-10 border-t-[3px] border-ink/20 pb-8">
        <h2 className="font-display text-xl font-black mb-3">1. Advisory, unofficial use</h2>
        <p className="text-[15px] leading-7 text-ink/70 mb-3">
          PHYSI lets you post a venue or timetable change and have coursemates confirm it by weighted quorum. Confirmed
          changes may be sealed into the PhysiChain block chain. Everything on PHYSI is advisory only: no emergency role,
          no school-official role, no guaranteed timetable accuracy, and no guarantee a posted change will be confirmed.
          The person who posts is responsible for the accuracy of their input. Do not rely on PHYSI for safety-critical or
          official scheduling decisions.
        </p>
      </section>

      <section className="mt-10 border-t-[3px] border-ink/20 pb-8">
        <h2 className="font-display text-xl font-black mb-3">2. Handles and sessions</h2>
        <p className="text-[15px] leading-7 text-ink/70 mb-3">
          You create a pseudonymous handle (lowercase, must include an underscore and a digit, e.g. alex_02) and set a
          password of 8–128 characters to lock your wallet. An authenticated session is required to vote, post, mine, or
          send $PHY. Signing out removes the local UI cache ({`physi_profile`}); the authoritative record is the database,
          not the local cache. Handles are pseudonymous, not anonymous: public chain activity is visible and linkable to
          your handle.
        </p>
      </section>

      <section className="mt-10 border-t-[3px] border-ink/20 pb-8">
        <h2 className="font-display text-xl font-black mb-3">3. Confirmation, blocks, and truth</h2>
        <p className="text-[15px] leading-7 text-ink/70 mb-3">
          A posted slip starts pending. Coursemates cast weighted yes/no votes; when the required weight is reached, the
          slip is confirmed. Confirmation and block inclusion are separate: only confirmed slips without an existing block
          link can enter a later mined block, and one event appears in at most one block. A mining seal orders and
          timestamps slips — it does not verify that a real-world timetable change actually happened. Empty rounds still
          chain. There is no silent edit or deletion of confirmed history.
        </p>
      </section>

      <section className="mt-10 border-t-[3px] border-ink/20 pb-8">
        <h2 className="font-display text-xl font-black mb-3">4. $PHY rewards</h2>
        <p className="text-[15px] leading-7 text-ink/70 mb-3">
          If your ticket is lowest when a round closes and reward eligibility is met, that round pays <strong>1 $PHY</strong>
          to your handle. If you were invited, your inviter receives a separate <strong>0.5 $PHY first-win reward</strong>
          when actually paid. Wallet balances are capped at <strong>10,000 $PHY</strong>; a capped wallet receives no
          additional balance. No XP, streak, difficulty, bar, or session bonus changes payout. Submitting a ticket does not
          mean you won.
        </p>
      </section>

      <section className="mt-10 border-t-[3px] border-ink/20 pb-8">
        <h2 className="font-display text-xl font-black mb-3">5. Sending $PHY (transfers)</h2>
        <p className="text-[15px] leading-7 text-ink/70 mb-3">
          Transfers require an authenticated sender and a valid recipient handle; you cannot send to yourself. The server
          checks the sender's balance before debiting. Every send burns <strong>2% (minimum 0.01 $PHY)</strong> and credits
          the net amount to the recipient; recipient balances are capped at 10,000 $PHY. Each transfer is recorded as
          transaction evidence. There is no cash-out, no trading, and no token sale: $PHY cannot be converted to fiat or
          withdrawn.
        </p>
      </section>

      <section className="mt-10 border-t-[3px] border-ink/20 pb-8">
        <h2 className="font-display text-xl font-black mb-3">6. What $PHY is not</h2>
        <p className="text-[15px] leading-7 text-ink/70 mb-3">
          $PHY is experimental campus credit. It has no naira or fiat backing, no guaranteed market value, no trading
          venue, no cash-out path, and no token sale. PHYSI makes no promise of public or government adoption and no
          external reward guarantee. $PHY records need not imply legal property, this is not investment advice, and no
          sale is implemented.
        </p>
      </section>

      <section className="mt-10 border-t-[3px] border-ink/20 pb-8">
        <h2 className="font-display text-xl font-black mb-3">7. Data and deletion</h2>
        <p className="text-[15px] leading-7 text-ink/70 mb-3">
          PHYSI does not promise to delete everything. Persistence and backups are operational; removal or deletion
          rights depend on functionality that is actually implemented and on applicable policy. The controls that exist
          are signing out (removes the local UI cache) and managing your handle on Profile. You should not assume a
          "delete all my data" guarantee.
        </p>
      </section>

      <section className="mt-10 border-t-[3px] border-ink/20 pb-8">
        <h2 className="font-display text-xl font-black mb-3">8. PhysiChain technical boundary</h2>
        <p className="text-[15px] leading-7 text-ink/70 mb-3">
          PHYSI runs on the canonical physicoin-v3 database. There is no v2 data migration, no service worker, and no
          offline event queue in this merge. Live data can fail and there is no fabricated fallback. PHYSI makes no
          independent public consensus claim. The SHA256 proof chain links blocks, but a chain seal is an ordering proof,
          not a guarantee of real-world truth.
        </p>
      </section>

      <section className="mt-10 border-t-[3px] border-ink/20 pb-8">
        <h2 className="font-display text-xl font-black mb-3">9. Questions and support</h2>
        <p className="text-[15px] leading-7 text-ink/70 mb-3">
          Report issues or ask questions through the product's current support channel. PHYSI does not publish a support
          email or phone number here; use the support path available in the app.
        </p>
      </section>

      <p className="mt-12 font-mono text-[11px] uppercase tracking-[0.14em] text-ink/55">
        PHYSI · advisory, not official university communication · $PHY has no cash value
      </p>
    </div>
  );
}
