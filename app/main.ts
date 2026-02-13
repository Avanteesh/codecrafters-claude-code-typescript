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
    },
    {
      "type": "function",
      "function": {
        "name": "Write",
        "description": "Write content to a file",
        "parameters": {
          "type": "object",
          "properties": {
            "file_path": {
              "type": "string",
              "description": "The path of the file to write to"
            },
            "content": {
              "type": "string",
              "description": "The content to write to the file"
            }
          },
          "required": ["file_path", "content"]
        }
      }
    },
    {
      "type": "function",
      "function": {
      "name": "Bash",
      "description": "Execute a shell command",
      "parameters": {
        "type": "object",
        "required": ["command"],
        "properties": {
          "command": {
            "type": "string",
            "description": "The command to execute"
          }
        }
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
        switch(functionName) {
          case "Read":
            const filePath = args.file_path;
            const content = await Bun.file(filePath).text();
            chatSession.push({
              role: "tool", content: content, tool_call_id: tool_call.id
            })
            break;
          case "Write":
            await Bun.write(args.file_path, args.content);
            chatSession.push({
              role: "tool",content: "success", tool_call_id: tool_call.id
            })
            break;
          case "Bash":
            const command = args.command.split(" ")
            const cmdout = await new Response(Bun.spawn(command).stdout).text();
            chatSession.push({
              role: "tool", content: cmdout, tool_call_id: tool_call.id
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
