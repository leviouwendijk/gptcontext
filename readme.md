# gptcontext

## background
Made this because the web interface of ChatGPTo is just horrendous. Even just after a few turns of messages, especially the input typing delays are excruciating.

This is a well-documented issue by now, and people keep coming up with all kinds of workarounds to solve it. 

[Reddit: slow performance and unresponsiveness of ChatGPT](https://www.reddit.com/r/ChatGPT/comments/1i1oom0/slow_performance_and_unresponsiveness_of_chatgpt/)

[OpenAI Community: ChatGPT-4 slow/hangs in Chrome](https://community.openai.com/t/chatgpt-4-slow-hangs-in-chrome-browser/744761/64)

[OpenAI Community: ChatGPT web app is very laggy](https://community.openai.com/t/chatgpt-web-app-is-very-laggy-not-just-responses-from-the-server-using-the-ui-is-very-laggy-issue-occurs-in-chrome-but-not-edge-any-ideas-how-to-troubleshoot/542085/9)

People emphasize of course clearing cache, disabling other extensions which are said to also cause interference. But this all doesn't seem very durable, or convenient. The problem is UI-load, it seems, so that should just be addressed head-on. Easy cache-clearing doesn't solve this anyway (talking about `⌥⌘E`, with dev tools enabled, in Safari), since it doesn't actually reduce the size of your loaded DOM contents.

The user-injected scripts are the most interesting, since they actually manipulate the DOM. But I don't want to install entire programs just to run some javascript in my browser that can persist beyond a single page load.

This problem should not exist. As people mentioned, OpenAI could solve this by making the front-end display only the latest N messages. But they didn't so you have to do it. That said, don't make this into a lot of work.

## the workarounds 
My first workaround has been a custom instruction (profile-wide) to set instructions around composing 'hand-offs', or extensive summaries to write according to a spec, once a chat got too slow to work on. But that does not always work all that well--you lose context nevertheless, it may emphasize wrong parts, and it just  isn't as good as actual N last messages.

I first tried to just (as other people have done in the above posts) inject a function that trims the DOM message divs, which signficantly reduced input delays. Then it was a nice addition to be able to render the messages to a text file to pass it as context to your next chat. So I added these together and ran them through the console. But having to keep doing that manual installing, with every chat, gets cumbersome quickly. 

## the solution
So, here is a Safari extension that allows it to persist. It latches onto chatgpt domain URLs, and creates a little menu where it tells you how many turns you have, how many it is keeping in the DOM, and a button to export your tail of N messages. Currently 40. You can then use the tail to start a new chat (instead of reducing everything down to a reductive summary).

This is intentionally simplistic. It does little, but it solves the problem of horrible load times in ChatGPT's web interface. Just let it trim the DOM elements and still allow you to render the all the necessary context to transfer onto your next chat--better than a summary could. 

Hopefully I won't need to touch it, or expand it. It forced me to deal with Xcode, and all its evils. (For some reason, that is beyond me, the first project got scrambled in some perpetual error state at the install phase, so I had to nuke it and start over).

