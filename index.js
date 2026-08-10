let userScore = 0;
let computerScore = 0;
let round = 0;

let bestScore = localStorage.getItem("rpsBestScore") || 0;

const choices = document.querySelectorAll(".choice");

const msg = document.querySelector("#msg");

const userScoreDisplay = document.querySelector("#user-score");

const computerScoreDisplay = document.querySelector("#computer-score");

const roundDisplay = document.querySelector("#round");

const bestScoreDisplay = document.querySelector("#best-score");

const resetButton = document.querySelector("#reset-btn");

bestScoreDisplay.innerText = bestScore;

// Computer Choice

const computerChoice = () => {
  const options = ["rock", "paper", "scissors"];

  const randomIndex = Math.floor(Math.random() * options.length);

  return options[randomIndex];
};

// Draw

const drawGame = () => {
  msg.innerText = "🤝 Game Draw! Play Again.";

  msg.style.backgroundColor = "#764ba2";
};

// Winner

const showWinner = (userWin, userChoice, computer) => {
  if (userWin) {
    userScore++;

    userScoreDisplay.innerText = userScore;

    msg.innerText = `🎉 You Win! ${userChoice} beats ${computer}`;

    msg.style.backgroundColor = "green";

    if (userScore > bestScore) {
      bestScore = userScore;

      bestScoreDisplay.innerText = bestScore;

      localStorage.setItem("rpsBestScore", bestScore);
    }
  } else {
    computerScore++;

    computerScoreDisplay.innerText = computerScore;

    msg.innerText = `😢 You Lose! ${computer} beats ${userChoice}`;

    msg.style.backgroundColor = "red";
  }
};

// Play Game

const playGame = (userChoice) => {
  const computer = computerChoice();

  round++;

  roundDisplay.innerText = round;

  if (userChoice === computer) {
    drawGame();
  } else {
    let userWin = true;

    if (userChoice === "rock") {
      userWin = computer === "paper" ? false : true;
    } else if (userChoice === "paper") {
      userWin = computer === "scissors" ? false : true;
    } else {
      userWin = computer === "rock" ? false : true;
    }

    showWinner(userWin, userChoice, computer);
  }
};

// Click Events

choices.forEach((choice) => {
  choice.addEventListener("click", () => {
    const userChoice = choice.getAttribute("id");

    playGame(userChoice);
  });
});

// Reset Game

resetButton.addEventListener("click", () => {
  userScore = 0;
  computerScore = 0;
  round = 0;

  userScoreDisplay.innerText = 0;

  computerScoreDisplay.innerText = 0;

  roundDisplay.innerText = 0;

  msg.innerText = "Choose your move!";

  msg.style.backgroundColor = "#764ba2";
});
