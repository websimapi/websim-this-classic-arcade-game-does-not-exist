const { useState, useEffect, useMemo } = React;
const { createRoot } = ReactDOM;

// Main App Component
function App() {
    return (
        <div className="container">
            <Header />
            <ArcadeGameGenerator />
            <GameGallery />
        </div>
    );
}

// Header Component
function Header() {
    return (
        <header className="header">
            <h1>This Playable Classic Arcade Game Does Not Exist</h1>
            <p>Generate fake arcade games with AI and share them with the world!</p>
        </header>
    );
}

// Arcade Game Generator Component
function ArcadeGameGenerator() {
    const [gamePrompt, setGamePrompt] = useState("");
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState("");
    const room = useMemo(() => new WebsimSocket(), []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!gamePrompt.trim()) {
            setError("Please enter a game description");
            return;
        }
        
        if (gamePrompt.length < 5) {
            setError("Game description is too short");
            return;
        }
        
        setError("");
        setGenerating(true);
        
        try {
            // Step 1: Generate detailed game description from the prompt
            const gameDescription = await generateGameDescription(gamePrompt);
            
            // Step 2: Generate game image from the description
            const imageUrl = await generateGameImage(gameDescription);
            
            // Step 3: Save the generated game to the database
            await room.collection('arcade_games').create({
                title: gameDescription.title,
                description: gameDescription.fullDescription,
                gameplay: gameDescription.gameplay,
                releaseYear: gameDescription.releaseYear,
                publisher: gameDescription.publisher,
                imageUrl: imageUrl,
                prompt: gamePrompt
            });
            
            // Reset form
            setGamePrompt("");
        } catch (error) {
            console.error("Error generating game:", error);
            setError("Failed to generate game. Please try again.");
        } finally {
            setGenerating(false);
        }
    };

    return (
        <div className="generator-form">
            <form onSubmit={handleSubmit}>
                <div className="form-group">
                    <label htmlFor="gamePrompt">Describe your arcade game idea:</label>
                    <textarea 
                        id="gamePrompt"
                        value={gamePrompt}
                        onChange={(e) => setGamePrompt(e.target.value)}
                        placeholder="E.g., A space shooter where you play as a pizza delivery drone fighting off hungry aliens"
                        disabled={generating}
                    />
                </div>
                {error && <p style={{ color: 'red', marginBottom: '10px' }}>{error}</p>}
                <button type="submit" className="btn" disabled={generating}>
                    {generating ? "Generating..." : "Generate Arcade Game"}
                </button>
            </form>
        </div>
    );
}

// Game Gallery Component
function GameGallery() {
    const [games, setGames] = useState([]);
    const [loading, setLoading] = useState(true);
    const room = useMemo(() => new WebsimSocket(), []);

    useEffect(() => {
        // Subscribe to changes in the arcade games collection
        const unsubscribe = room.collection('arcade_games').subscribe((latestGames) => {
            setGames(latestGames.reverse()); // Newest first
            setLoading(false);
        });

        return () => unsubscribe();
    }, [room]);

    if (loading) {
        return (
            <div className="loading">
                <div className="loader"></div>
            </div>
        );
    }

    if (games.length === 0) {
        return (
            <div className="empty-state">
                <p>No arcade games have been generated yet. Be the first to create one!</p>
            </div>
        );
    }

    return (
        <div>
            <h2 style={{ marginBottom: '20px', textAlign: 'center' }}>Community Arcade Cabinet</h2>
            <div className="gallery">
                {games.map((game) => (
                    <GameCard key={game.id} game={game} />
                ))}
            </div>
        </div>
    );
}

// Game Card Component
function GameCard({ game }) {
    return (
        <div className="game-card">
            <img src={game.imageUrl} alt={game.title} />
            <div className="game-card-content">
                <h3>{game.title}</h3>
                <p>{game.description}</p>
                <div className="meta">
                    <span>{game.publisher}, {game.releaseYear}</span>
                    <span>By: {game.username}</span>
                </div>
            </div>
        </div>
    );
}

// Helper function to generate detailed game description using LLM
async function generateGameDescription(prompt) {
    const completion = await websim.chat.completions.create({
        messages: [
            {
                role: "system",
                content: `You are a vintage arcade game historian and designer. Create a detailed description of a fictional classic arcade game based on the user's prompt.
                Respond directly with JSON, following this JSON schema, and no other text:
                {
                    "title": "Name of the arcade game (catchy and period-appropriate)",
                    "releaseYear": "A year between 1978 and 1995",
                    "publisher": "A fictional game publisher name",
                    "fullDescription": "A 2-3 sentence overview of the game's concept",
                    "gameplay": "Detailed description of how the game is played, controls, scoring, and objectives (3-5 sentences)",
                    "cabinet": "Description of what the arcade cabinet would look like"
                }`
            },
            {
                role: "user",
                content: prompt
            }
        ],
        json: true
    });

    return JSON.parse(completion.content);
}

// Helper function to generate game image using LLM
async function generateGameImage(gameDescription) {
    const imagePrompt = `Create pixel art style image of an 80s arcade game called "${gameDescription.title}". 
    The game is about ${gameDescription.fullDescription}. 
    The arcade cabinet looks like: ${gameDescription.cabinet}. 
    The screen should show the gameplay: ${gameDescription.gameplay}.
    Make it look like a screenshot from a vintage arcade machine with pixel art graphics.`;

    const result = await websim.imageGen({
        prompt: imagePrompt,
        aspect_ratio: "1:1"
    });

    return result.url;
}

// Render the app
const root = createRoot(document.getElementById('root'));
root.render(<App />);

