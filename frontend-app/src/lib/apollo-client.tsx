"use client";

import {
  ApolloClient,
  InMemoryCache,
  ApolloProvider,
  createHttpLink,
} from "@apollo/client";
import { setContext } from "@apollo/client/link/context";

const httpLink = createHttpLink({
  uri: process.env.NEXT_PUBLIC_API_GATEWAY_URL // Arahkan ke API Gateway
    ? `${process.env.NEXT_PUBLIC_API_GATEWAY_URL}/graphql`
    : "http://localhost:3000/graphql",
});

const authLink = setContext((_, { headers }) => {
  // Cek apakah kode berjalan di browser
  let token = null;
  if (typeof window !== "undefined") {
    token = localStorage.getItem("jwt-token");
  }

  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : "",
    },
  };
});

const client = new ApolloClient({
  link: authLink.concat(httpLink),
  cache: new InMemoryCache(),
});

export function ApolloWrapper({ children }: { children: React.ReactNode }) {
  return <ApolloProvider client={client}>{children}</ApolloProvider>;
}
