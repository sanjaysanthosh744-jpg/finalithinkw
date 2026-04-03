export async function suggestDatePlans(timezone1: string, timezone2: string) {
  // Returns hardcoded creative date ideas since we don't have Gemini API key configured
  const ideas = [
    {
      title: "Sunset & Sunrise Dinner",
      description: "One partner watches the sunset while the other watches the sunrise — share a meal on video call during the magic hour.",
      whyItWorks: `With timezones ${timezone1} and ${timezone2}, you can catch overlapping golden hours.`
    },
    {
      title: "Virtual Museum Tour",
      description: "Pick a museum with a virtual tour (like the Louvre or MET) and explore together over video call, sharing your favorite pieces.",
      whyItWorks: "Works at any time — just sync up and explore together!"
    },
    {
      title: "Cook the Same Recipe",
      description: "Choose a recipe, shop for ingredients, and cook together over video call. Bonus: rate each other's dishes!",
      whyItWorks: "Great for any timezone — one can cook dinner, the other brunch!"
    },
    {
      title: "Movie Night Sync",
      description: "Use a streaming sync service to watch a movie at the same time while video chatting during pauses.",
      whyItWorks: "Perfect weekend activity regardless of time difference."
    },
    {
      title: "Love Letter Exchange",
      description: "Write each other handwritten letters, take photos, and share them in the app. Old school romance!",
      whyItWorks: "The anticipation makes it exciting — works across any timezone."
    }
  ];
  
  // Return 3 random ideas
  const shuffled = ideas.sort(() => 0.5 - Math.random());
  return shuffled.slice(0, 3);
}
