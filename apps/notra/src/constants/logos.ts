import amazon from "../assets/logos/amazon.svg";
import anthropic from "../assets/logos/anthropic.svg";
import apple from "../assets/logos/apple.svg";
import bytedance from "../assets/logos/bytedance.svg";
import cohere from "../assets/logos/cohere.svg";
import commonCrawl from "../assets/logos/common-crawl.svg";
import duckduckgo from "../assets/logos/duckduckgo.svg";
import exa from "../assets/logos/exa.svg";
import firecrawl from "../assets/logos/firecrawl.svg";
import google from "../assets/logos/google.svg";
import keenable from "../assets/logos/keenable.svg";
import linkup from "../assets/logos/linkup.svg";
import meta from "../assets/logos/meta.svg";
import microsoft from "../assets/logos/microsoft.svg";
import mistral from "../assets/logos/mistral.svg";
import openai from "../assets/logos/openai.svg";
import parallel from "../assets/logos/parallel.svg";
import perplexity from "../assets/logos/perplexity.svg";
import tavily from "../assets/logos/tavily.svg";
import valyu from "../assets/logos/valyu.svg";
import yandex from "../assets/logos/yandex.svg";
import you from "../assets/logos/you.svg";

/** Each crawler operator's logo, keyed by `Crawler.operator`. */
export const operatorLogos: Readonly<Record<string, string>> = {
  Amazon: amazon,
  Anthropic: anthropic,
  Apple: apple,
  ByteDance: bytedance,
  Cohere: cohere,
  "Common Crawl": commonCrawl,
  DuckDuckGo: duckduckgo,
  Exa: exa,
  Firecrawl: firecrawl,
  Google: google,
  Keenable: keenable,
  Linkup: linkup,
  Meta: meta,
  Microsoft: microsoft,
  Mistral: mistral,
  OpenAI: openai,
  Parallel: parallel,
  Perplexity: perplexity,
  Tavily: tavily,
  Valyu: valyu,
  Yandex: yandex,
  "You.com": you,
};
