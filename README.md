# Four-option voting on a local Ethereum network

This prototype follows a ballot from a browser form to a Solidity contract and back to a live results table. It lets a participant choose one of two candidates, cast a protest vote or record uncertainty. Each choice increments its own counter, so someone can distinguish an explicit protest or undecided vote from abstention.

**Scope** — An educational demonstration on a disposable Ganache network. The contract enforces one accepted vote per sender address for one deployment. A person can control several addresses. Transactions and event data are public, and the project has no voter registry, secret ballot, closing time or identity verification. It is unsuitable for a real election.

## What happens when someone votes

| ID | Choice stored by the constructor | Meaning in the demo |
| ---: | --- | --- |
| 1 | Candidate 1 | Vote for the first candidate |
| 2 | Candidate 2 | Vote for the second candidate |
| 3 | Protest Vote | Explicitly reject the offered candidates |
| 4 | Unsure | Record an undecided response |

[The Election contract](contracts/Election.sol) creates these entries once, starting at ID 1. Each `Candidate` stores its ID, display name and running `voteCount`. The public `candidatesCount` getter supplies the upper bound. Only the private constructor helper adds options.

1. [The page](src/index.html) loads jQuery, Bootstrap, Web3 and the Truffle contract wrapper. [The client](src/js/app.js) requests wallet accounts through `window.ethereum` when available. It otherwise tries the local HTTP provider on port 7545.
2. The client fetches `Election.json`, locates the deployment for the connected network and reads the candidate entries. It also checks `voters(account)` and hides the form for an address that has already voted.
3. Submitting the form calls `vote(candidateId)`. The contract requires an unused sender and an ID between 1 and `candidatesCount`. A failed requirement reverts the transaction.
4. An accepted transaction marks the sender, increments exactly one counter and emits `votedEvent` with the indexed candidate ID. The client attempts to refresh the table when it receives the event. The contract remains the authoritative source if the page fails to update.

## Run the contract locally

Use Node.js with npm, Truffle 5 and Ganache 7 in a disposable development environment. The contract pins Solidity **0.4.20**. The project is based on a legacy tutorial, so use the named tool versions when reproducing it. Use only test accounts with local test ETH.

```sh
git clone https://github.com/TimurKalinskov/voting_system.git
cd voting_system
npm ci
npx truffle@5.11.5 compile --all
```

Start Ganache in a separate terminal and leave it running. Keep any generated development credentials local.

```sh
npx ganache@7.9.1 --server.host 127.0.0.1 --server.port 7545 --chain.networkId 1337 --chain.chainId 1337
```

[Truffle configuration](truffle-config.js) expects `localhost:7545` and network ID `1337`. If the machine resolves localhost to IPv6 while Ganache listens on IPv4, use `127.0.0.1` as the development host in your local configuration. In the first terminal, run the migrations and open a console.

```sh
npx truffle@5.11.5 migrate --network development
npx truffle@5.11.5 console --network development
```

The [migration scripts](migrations/) deploy the migration tracker followed by `Election`. Truffle writes generated artifacts to `build/contracts/`. A fresh deployment starts with four zero counters. To restart the ballot on a disposable chain, rerun the migration with `--reset`. That creates a new deployment with fresh state.

## Verify the ballot without a browser

Enter the following lines one at a time in the Truffle console on a fresh deployment.

```js
const ballot = await Election.deployed()
const accounts = await web3.eth.getAccounts()
(await ballot.candidatesCount()).toString()
const receipt = await ballot.vote(3, { from: accounts[0] })
receipt.logs[0].event
await ballot.voters(accounts[0])
(await ballot.candidates(3))[2].toString()
```

Expected results are `"4"`, `"votedEvent"`, `true` and `"1"`. The following two calls should each revert. Enter them separately. The first repeats a vote from the same address. The second uses an out-of-range option with a fresh address.

```js
await ballot.vote(1, { from: accounts[0] })
await ballot.vote(5, { from: accounts[1] })
```

The second address should still be eligible. It can submit `await ballot.vote(4, { from: accounts[1] })`. Check the fourth counter or inspect the transaction receipt.

## Browser demo

Run `npm run dev` from the repository root. [lite-server configuration](bs-config.json) serves both `src/` and `build/contracts/`. Open [the local page](http://localhost:3000/) and check [the deployment artifact](http://localhost:3000/Election.json) if the page stays on “Loading...”. Connect a development wallet to the same local chain and choose an unused test address.

The page loads Web3 1.3.3 and `@truffle/contract` 4.3.5 from CDNs. The npm dependency on Web3 4 does not determine the browser version. The script mixes injected account requests with `getCoinbase` and a legacy `.watch()` subscription. Account selection and automatic refresh can vary by provider. If the table stalls, check the selected network and use the console to inspect the on-chain count before trying again.

## Test results and project status

Run `npx truffle@5.11.5 test --network development` on an isolated local chain. The inherited `npm test` script is a placeholder.

| Check | Result |
| --- | --- |
| Solidity build | Compiled with 0.4.20. The migration tracker emits warnings about implicit visibility. |
| [Original suite](test/election.js) | Three tests passed and two failed in an isolated Ganache run with Truffle 5.11.5. One assertion still expects two choices. The repeat-vote test starts the first vote without awaiting its result. |
| Independent contract check | On a fresh instance, options 3 and 4 incremented correctly and emitted their IDs. An already-used address and IDs 0 and 5 reverted. |
| Browser interaction | The contract was tested independently. The complete wallet and event refresh flow still needs a browser compatibility pass. |

The most useful next changes are to update the two-choice expectation, wait for the first transaction in the repeat-vote test, isolate each test deployment and unify the wallet and event APIs. The original source and tests are preserved here so the behavior can be reproduced.

## Origin

This project adapts [Dapp University's Election tutorial](https://github.com/dappuniversity/election/tree/2019_update) and its [video walkthrough](https://youtu.be/3681ZYbDSSk). This version expands the ballot to four choices and requests accounts through an injected wallet. It runs on one local EVM network. It does not implement a bridge or a separate sidechain protocol.
