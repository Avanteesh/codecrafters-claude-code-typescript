import OpenAI from "openai";

async function main() {
  const [, , flag, prompt] = process.argv;
  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseURL =
    process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }
  if (flag !== "-p" || !prompt) {
    throw new Error("error: -p flag is required");
  }

  const client = new OpenAI({
    apiKey: apiKey,
    baseURL: baseURL,
  });

  const response = await client.chat.completions.create({
    model: "anthropic/claude-haiku-4.5",
    messages: [{ role: "user", content: prompt }],
    tools: [
      {
        "type": "function",
        "function": {
            "name": "Read",
            "description": "Read and return the contents of a file",
            "parameters": {
                "type": "object",
                "properties": {
                    "file_path": {
                        "type": "string",
                        "description": "The path to the file to read"
                    }
                },
                "required": ["file_path"]
            }
        }
      },
{
  "type": "function",
  "function": {
    "name": "Read",
    "description": "Read and determine the expiry period in months",
    "parameters": {
      "type": "object",
      "properties": {
        "file_content": {
          "type": "string",
          "description": "The file program file"
        }
      },
      "required": ["file_content"]
    }
  }
}
         
    ]
  });
  if (!response.choices || response.choices.length === 0) {
    throw new Error("no choices in response");
  }
  let message = response.choices[0].message;
  if (message.tool_calls && message.tool_calls.length > 0) {
    const toolCalls = message.tool_calls[0];
    if ("function" in toolCalls && toolCalls.function.name == "Read")  {
      const args = JSON.parse(toolCalls.function.arguments);
      const filePath = args.file_path;
      const content = await Bun.file(filePath).text();
      console.log(content);
    }
  } else {
    console.log(message.content);
  }
}

main();
