import { describe, expect, it } from "vitest";
import { FunctionValidator } from "#commands/check/validate/validator/function-validator";
import { createTSSourceFile } from "../../utils/create-ts-source-file.js";
import { parseJSDocFromNode } from "../../utils/parse-jsdoc-from-node.js";

// Every test asks the same question: the JSDoc has `user.nickname`, so does `check` report it?
//
// - Yes, when the function says what a user looks like, and there is no `nickname`.
// - No, when the function does not say it. The caller can pass a user that has a `nickname`.

const TYPES = `
  interface User { id: string }
  interface Guest { id: string; visitedAt: string }
  interface Admin extends User { role: string }
  class Account { id = "" }
`;

describe("@param user.nickname, when the type of user has no nickname", () => {
  describe("is reported, because the function says what a user looks like", () => {
    it.each([
      "(user: { id: string })",
      "(user?: { id: string })",
      "(user: User)",
      "(user: Admin)",
      "(user: Account)",
      "(user: User | Guest)",
      "(user: User & Guest)",
      "(user: Partial<User>)",
      '(user: Omit<Guest, "visitedAt">)',
      '(user: Record<"id", string>)',
    ])("function greet%s", parameters => {
      const unusedNames = findUnusedNames(`
        /**
         * @param user - The user to greet
         * @param user.id - The id of the user
         * @param user.nickname - The type does not have this
         */
        function greet${parameters} {}
      `);

      expect(unusedNames).toEqual(["user.nickname"]);
    });
  });

  describe("is not reported, because the caller can pass a user that has it", () => {
    it.each([
      "<T>(user: T)",
      "<T extends { id: string }>(user: T)",
      "<T extends User>(user: Partial<T>)",
      '<T extends Guest>(user: Omit<T, "visitedAt">)',
      "<T>(user: { [Key in keyof T]: string })",
      "<T>(user: T & { id: string })",
      "<T>(user: T | { id: string })",
      "<T, Key extends keyof T>(user: T[Key])",
      "<T>(user: T extends string ? User : Guest)",
      "(user: Record<string, string>)",
      "(user: { id: string; [key: string]: string })",
    ])("function greet%s", parameters => {
      const unusedNames = findUnusedNames(`
        /**
         * @param user - The user to greet
         * @param user.id - The id of the user
         * @param user.nickname - The caller decides if this is there
         */
        function greet${parameters} {}
      `);

      expect(unusedNames).toEqual([]);
    });
  });

  describe("is not reported, because the type says nothing about a user", () => {
    it.each(["any", "unknown", "object", "{}", "TypeThatIsNotInstalled"])("function greet(user: %s)", type => {
      const unusedNames = findUnusedNames(`
        import type { TypeThatIsNotInstalled } from "not-installed";

        /**
         * @param user - The user to greet
         * @param user.nickname - Nobody knows if this is there
         */
        function greet(user: ${type}) {}
      `);

      expect(unusedNames).toEqual([]);
    });
  });
});

describe("@param names that need a closer look", () => {
  it("accepts a name that only one type of a union has", () => {
    const unusedNames = findUnusedNames(`
      /**
       * @param story - The story to share
       * @param story.imageUrl - Only an image story has this
       * @param story.color - Only a color story has this
       * @param story.colour - No story has this
       */
      function share(story: { imageUrl: string } | { color: string }) {}
    `);

    expect(unusedNames).toEqual(["story.colour"]);
  });

  it("accepts the names of both sides of a conditional type", () => {
    const unusedNames = findUnusedNames(`
      type Story<T extends object> = "imageUrl" extends keyof T ? { imageUrl: string } : { color: string };

      /**
       * @param story - The story to share
       * @param story.imageUrl - The story has this when the caller passes an image
       * @param story.color - The story has this when the caller passes no image
       */
      function share<T extends Story<T>>(story: T) {}
    `);

    expect(unusedNames).toEqual([]);
  });

  it("looks below a property in the same way", () => {
    const unusedNames = findUnusedNames(`
      /**
       * @param team - The team to greet
       * @param team.leader - The type says what a leader looks like
       * @param team.leader.id - So this is right
       * @param team.leader.nickname - And this is wrong
       * @param team.guest - The caller decides what a guest looks like
       * @param team.guest.nickname - So this can be there
       */
      function greetTeam<T>(team: { leader: User; guest: T }) {}
    `);

    expect(unusedNames).toEqual(["team.leader.nickname"]);
  });

  it.each([
    "interface Member extends TypeThatIsNotInstalled { id: string }",
    "interface Base extends TypeThatIsNotInstalled {} interface Member extends Base { id: string }",
    'class Member extends TypeThatIsNotInstalled { id = "" }',
  ])("accepts any name when nobody knows what the type inherits: %s", declaration => {
    const unusedNames = findUnusedNames(`
      import { TypeThatIsNotInstalled } from "not-installed";
      ${declaration}

      /**
       * @param member - The member to greet
       * @param member.id - The id of the member
       * @param member.nickname - The type can inherit this
       */
      function greet(member: Member) {}
    `);

    expect(unusedNames).toEqual([]);
  });

  it("accepts any name when nobody knows what a generic type inherits", () => {
    const unusedNames = findUnusedNames(`
      import type { TypeThatIsNotInstalled } from "not-installed";
      interface Box<Value> extends TypeThatIsNotInstalled<Value> { value: Value }

      /**
       * @param box - The box to open
       * @param box.value - The value in the box
       * @param box.size - The type can inherit this
       */
      function open(box: Box<string>) {}
    `);

    expect(unusedNames).toEqual([]);
  });

  it("reports a property that Omit takes away", () => {
    const unusedNames = findUnusedNames(`
      /**
       * @param guest - The guest to greet
       * @param guest.visitedAt - Omit takes this away
       */
      function greet(guest: Omit<Guest, "visitedAt">) {}
    `);

    expect(unusedNames).toEqual(["guest.visitedAt"]);
  });

  it("does not mix up an array with its items", () => {
    const unusedNames = findUnusedNames(`
      /**
       * @param users - The users to greet
       * @param users.length - An array has this
       * @param users.id - A user has this, but an array does not
       */
      function greetAll(users: User[]) {}
    `);

    expect(unusedNames).toEqual(["users.id"]);
  });

  it("always reports a name that is no parameter, because the function decides its parameters", () => {
    const unusedNames = findUnusedNames(`
      /**
       * @param user - The user to greet
       * @param nickname - The function has no such parameter
       */
      function greet<T>(user: T) {}
    `);

    expect(unusedNames).toEqual(["nickname"]);
  });
});

/** Runs `check` on the only function in the code, and returns the names that it reports as unused. */
function findUnusedNames(code: string): string[] {
  const [documentedFunction] = createTSSourceFile(TYPES + code).getFunctions();
  if (documentedFunction == null) {
    throw new Error("The code needs a function");
  }

  const { errors } = new FunctionValidator(documentedFunction, parseJSDocFromNode(documentedFunction)).validate();

  return errors.filter(error => error.type === "unused_param").map(error => error.target);
}
