
const form = document.querySelector("#battle-form");
const firstInput = document.querySelector("#first-pokemon");
const secondInput = document.querySelector("#second-pokemon");
const message = document.querySelector("#message");
const battleCount = document.querySelector("#battle-count");
const battleLog = document.querySelector("#battle-log");
const clearButton = document.querySelector("#clear-button");

// battle history is stored in this array. Each element is a battle object.
let battles = [];

// "submit" happens when the user clicks Battle or presses Enter.
form.addEventListener("submit", async (event) => {

  event.preventDefault();

  const firstName = firstInput.value.trim().toLowerCase();
  const secondName = secondInput.value.trim().toLowerCase();

  if (firstName === "" || secondName === "") {
    showMessage("Please enter two Pokemon names.");
    return; 
  }

  if (firstName === secondName) {
    showMessage("Choose two different Pokemon.");
    return;
  }


  firstInput.value = "";
  secondInput.value = "";

  showMessage("");

  setLoading(true);

  try {
    const results = await Promise.allSettled([
      getPokemon(firstName),
      getPokemon(secondName)
    ]);

    // If a request failed because the network/API could not be reached
    const networkFailure = results.find(
      (result) => result.status === "rejected"
    );

    if (networkFailure) {
      showMessage("PokeAPI couldn't be reached. Please try again.");
      console.error(networkFailure.reason);
      return;
    }

    const firstPokemon = results[0].value;
    const secondPokemon = results[1].value;

    if (!firstPokemon.found) {
      showMessage(`No Pokemon named ${firstName}.`);
      return;
    }

    if (!secondPokemon.found) {
      showMessage(`No Pokemon named ${secondName}.`);
      return;
    }

    const battle = createBattle(firstPokemon, secondPokemon);

    // Add the new battle to the history array.
    battles.push(battle);

    renderBattles();

    // Successful battle clears any message.
    showMessage("");
  } catch (error) {

    console.error(error);
    showMessage("PokeAPI couldn't be reached. Please try again.");
  } finally {

    setLoading(false);
  }
});

// clear all button

clearButton.addEventListener("click", () => {
  // Replace the history with an empty array.
  battles = [];

  // Update count and remove all cards from the page.
  renderBattles();

  showMessage("");
});


// fetch a Pokemon from Pokeapi

async function getPokemon(name) {

  const url = `https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(name)}`;
  const response = await fetch(url);


  if (!response.ok) {

    return {
      found: false,
      requestedName: name
    };
  }

  const data = await response.json();

  const totalStats = data.stats.reduce((sum, stat) => {
    return sum + stat.base_stat;
  }, 0);


  const types = data.types
    .sort((a, b) => a.slot - b.slot)
    .map((item) => item.type.name)
    .join(", ");

  // Return only the information battle card needs.
  return {
    found: true,
    name: data.name,
    types: types,
    totalStats: totalStats,
    sprite: data.sprites.front_default
  };
}

// compare two Pokemon and return a battle object with the result

function createBattle(first, second) {
  let result;

  // Compare the total base stats from API data.
  if (first.totalStats > second.totalStats) {
    result = `${first.name} wins!`;
  } else if (second.totalStats > first.totalStats) {
    result = `${second.name} wins!`;
  } else {
    // Equal totals mean tie.
    result = "It's a tie!";
  }


  return {
    id: crypto.randomUUID(),
    result: result,
    first: first,
    second: second
  };
}

// render the battle history on the page

function renderBattles() {
  // Update count. Singular/plural grammar: "1 battle", "2 battles".
  battleCount.textContent =
    `${battles.length} ${battles.length === 1 ? "battle" : "battles"}`;

  battleLog.replaceChildren();

  for (const battle of battles) {
    // Create one article element for this battle.
    const card = document.createElement("article");
    card.className = "battle-card";

    // Result heading, e.g. "charizard wins!" or "It's a tie!"
    const resultHeading = document.createElement("h2");
    resultHeading.className = "battle-result";
    resultHeading.textContent = battle.result;
    card.append(resultHeading);

    // Container for the two Pokemon side by side.
    const pair = document.createElement("div");
    pair.className = "pokemon-pair";

    /*
    Determine who won. For tie, both booleans are false.
    startsWith() checks whether the result begins with that Pokemon's name.
    */
    const firstIsWinner = battle.result.startsWith(`${battle.first.name} wins!`);
    const secondIsWinner = battle.result.startsWith(`${battle.second.name} wins!`);

    // Build each Pokemon display with a helper function.
    const firstElement = createPokemonElement(battle.first, firstIsWinner);
    const secondElement = createPokemonElement(battle.second, secondIsWinner);

    pair.append(firstElement, secondElement);
    card.append(pair);

    // Make a Remove button for this battle.
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "remove-button";
    removeButton.textContent = "Remove";


    removeButton.addEventListener("click", () => {
      battles = battles.filter((item) => item.id !== battle.id);
      renderBattles();
    });

    card.append(removeButton);

    battleLog.append(card);
  }
}

// sprite code

function createPokemonElement(pokemon, isWinner) {

  const section = document.createElement("div");
  section.className = "pokemon";

  // Image element.
  const image = document.createElement("img");


  image.setAttribute("src", pokemon.sprite || "");
  image.setAttribute("alt", `${pokemon.name} front sprite`);

  // If the sprite URL fails, hide the broken image icon.
  image.addEventListener("error", () => {
    image.style.visibility = "hidden";
  });


  const info = document.createElement("div");
  info.className = "pokemon-info";

  // Pokemon name.
  const name = document.createElement("div");
  name.className = "pokemon-name";
  name.textContent = pokemon.name;

  // winner has green text
  if (isWinner) {
    name.style.color = "green";
  }

  // types
  const types = document.createElement("div");
  types.className = "types";
  types.textContent = pokemon.types;

  // BST
  const stats = document.createElement("div");
  stats.textContent = `Total stats: ${pokemon.totalStats}`;

  // Put name, types, and stats inside the information wrapper.
  info.append(name, types, stats);

  // Put sprite and information inside the Pokemon wrapper.
  section.append(image, info);

  // Return the completed element to renderBattles().
  return section;
}

// ---------------------------------------------------------------------------
// STEP 8: Small helper functions.
// ---------------------------------------------------------------------------

function showMessage(text) {
  /*
  textContent treats text as text, not HTML.
  This is safer than assigning innerHTML.
  */
  message.textContent = text;
}

function setLoading(isLoading) {
  // Find the Battle submit button inside the form.
  const battleButton = form.querySelector('button[type="submit"]');

  // Disable it while requests are running.
  battleButton.disabled = isLoading;

  // Change the label to show what is happening.
  battleButton.textContent = isLoading ? "Loading..." : "Battle";
}
