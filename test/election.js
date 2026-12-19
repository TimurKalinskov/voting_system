const assert = require("node:assert/strict");
const Election = artifacts.require("Election");

contract("Election", function (accounts) {
  const choices = ["Candidate 1", "Candidate 2", "Protest Vote", "Unsure"];
  let election;

  beforeEach(async function () {
    election = await Election.new();
  });

  async function tallies() {
    return Promise.all(choices.map(async (_, index) => {
      const candidate = await election.candidates(index + 1);
      return candidate[2].toNumber();
    }));
  }

  it("initializes with four ballot choices", async function () {
    const count = await election.candidatesCount();
    assert.equal(count.toNumber(), choices.length);
  });

  it("assigns the correct ID, label and zero votes to every choice", async function () {
    for (const [index, name] of choices.entries()) {
      const id = index + 1;
      const candidate = await election.candidates(id);
      assert.equal(candidate[0].toNumber(), id);
      assert.equal(candidate[1], name);
      assert.equal(candidate[2].toNumber(), 0);
    }
  });

  it("records each valid vote and emits the chosen ID", async function () {
    const expected = choices.map(() => 0);
    for (const index of choices.keys()) {
      const id = index + 1;
      const voter = accounts[index];
      const receipt = await election.vote(id, { from: voter });

      assert.equal(receipt.logs.length, 1);
      assert.equal(receipt.logs[0].event, "votedEvent");
      assert.equal(receipt.logs[0].args._candidateId.toNumber(), id);
      assert.equal(await election.voters(voter), true);
      expected[index]++;
      assert.deepEqual(await tallies(), expected);
    }
  });

  it("rejects invalid IDs without using up the sender's vote", async function () {
    const voter = accounts[0];
    for (const id of [0, choices.length + 1, 99]) {
      await assert.rejects(election.vote(id, { from: voter }), /\brevert\b/i);
      assert.equal(await election.voters(voter), false);
      assert.deepEqual(await tallies(), [0, 0, 0, 0]);
    }

    await election.vote(4, { from: voter });
    assert.deepEqual(await tallies(), [0, 0, 0, 1]);
  });

  it("rejects double voting even when the sender changes choices", async function () {
    const voter = accounts[0];
    await election.vote(2, { from: voter });
    assert.equal(await election.voters(voter), true);
    assert.deepEqual(await tallies(), [0, 1, 0, 0]);

    for (const id of [2, 3]) {
      await assert.rejects(election.vote(id, { from: voter }), /\brevert\b/i);
      assert.equal(await election.voters(voter), true);
      assert.deepEqual(await tallies(), [0, 1, 0, 0]);
    }
  });
});
