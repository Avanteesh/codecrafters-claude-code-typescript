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
  const tools = [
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
      } 
  ];
  const chatSession: Array<{
    role: "user" | "assistant" | "tool",
    content?: string, tool_call_id: string
  }> = [{role: "user", content: prompt}];
  while (true)  {
    const response = await client.chat.completions.create({
      model: "anthropic/claude-haiku-4.5",
      messages: chatSession,
      tools: tools
    });
    if (!response.choices || response.choices.length === 0) {
      throw new Error("no choices in response");
    }
    let message = response.choices[0].message;
    chatSession.push({
      role: "assistant",content: message.content ?? null,
      ...(message.tool_calls ? { tool_calls: message.tool_calls } : {})
    });
    if (message.tool_calls && message.tool_calls.length > 0) {
      for (let tool_call of message.tool_calls) {
        const functionName = tool_call.function.name;
        const args = JSON.parse(tool_call.function.arguments);
        if (functionName == "Read")  {
          const filePath = args.file_path;
          const content = await Bun.file(filePath).text();
          chatSession.push({
            role: "tool", content: content, tool_call_id: tool_call.id
          })
        }
      }
      continue;
    }
    if (message.content)  {
      console.log(message.content);
    }
    break;
  }
}

main();
