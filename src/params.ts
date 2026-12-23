import type { PathParams, PathRule } from './types.ts';

type Letter =
  | ('a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'i' | 'j' | 'k' | 'l' | 'm')
  | ('n' | 'o' | 'p' | 'q' | 'r' | 's' | 't' | 'u' | 'v' | 'w' | 'x' | 'y' | 'z');
type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
type NameCharacter = Letter | Uppercase<Letter> | Digit | '_';

/** Splits "id/edit" into ["id", "/edit"]. */
type ReadName<
  Text extends string,
  Name extends string = '',
> = Text extends `${infer Next}${infer Rest}`
  ? Next extends NameCharacter
    ? ReadName<Rest, `${Name}${Next}`>
    : [Name, Text]
  : [Name, Text];

/** Returns what follows the parenthesis that closes a group, after the one that opens it. */
type SkipGroup<Text extends string, Depth extends 0[] = [0]> = Depth extends [
  0,
  ...infer Outer extends 0[],
]
  ? Text extends `${infer Next}${infer Rest}`
    ? SkipGroup<Rest, Next extends '(' ? [0, ...Depth] : Next extends ')' ? Outer : Depth>
    : ''
  : Text;

type SkipPattern<Text extends string> = Text extends `(${infer Rest}` ? SkipGroup<Rest> : Text;

type AddParam<Params, Name extends string | number, Rest extends string> = Rest extends `?${string}`
  ? Params & { [Key in Name]?: string }
  : Rest extends `*${string}`
    ? Params & { [Key in Name]?: string[] }
    : Rest extends `+${string}`
      ? Params & { [Key in Name]: string[] }
      : Params & { [Key in Name]: string };

/**
 * `Groups` counts the groups without a name, because their names are 0, 1, 2 and so on. Braces are
 * rare, so they get the generic type instead of a wrong one.
 */
type Parse<
  Text extends string,
  Params,
  Groups extends 0[] = [],
> = Text extends `\\${string}${infer Rest}`
  ? Parse<Rest, Params, Groups>
  : Text extends `{${string}`
    ? PathParams
    : Text extends `:${infer Rest}`
      ? ReadName<Rest> extends [infer Name extends string, infer After extends string]
        ? Parse<SkipPattern<After>, AddParam<Params, Name, SkipPattern<After>>, Groups>
        : never
      : Text extends `(${infer Rest}`
        ? Parse<
            SkipGroup<Rest>,
            AddParam<Params, Groups['length'], SkipGroup<Rest>>,
            [0, ...Groups]
          >
        : Text extends `[[...${infer Name}]]${infer Rest}`
          ? Parse<Rest, Params & { [Key in Name]?: string[] }, Groups>
          : Text extends `[...${infer Name}]${infer Rest}`
            ? Parse<Rest, Params & { [Key in Name]: string[] }, Groups>
            : Text extends `[${infer Name}]${infer Rest}`
              ? Parse<Rest, Params & { [Key in Name]: string }, Groups>
              : Text extends `${string}${infer Rest}`
                ? Parse<Rest, Params, Groups>
                : Params;

type Flatten<Type> = { [Key in keyof Type]: Type[Key] };

type ParamsOfPath<Path extends string> = string extends Path
  ? PathParams
  : Path extends `!${string}`
    ? never
    : Flatten<Parse<Path, unknown>>;

type ParamsOfPattern<Pattern> = Pattern extends string
  ? ParamsOfPath<Pattern>
  : Pattern extends RegExp
    ? PathParams
    : Pattern extends PathRule
      ? ParamsOfPattern<Pattern['path'] extends readonly (infer Path)[] ? Path : Pattern['path']>
      : never;

type KeysOf<Union> = Union extends unknown ? keyof Union : never;

type KeysOfAll<Union, Key = KeysOf<Union>> = Key extends PropertyKey
  ? [Union] extends [{ [_ in Key]: unknown }]
    ? Key
    : never
  : never;

type ValueOf<Union, Key> = Union extends unknown
  ? Key extends keyof Union
    ? Exclude<Union[Key], undefined>
    : never
  : never;

/** Joins the parameters of several patterns: the ones that only some of them have are optional. */
type Join<Union> =
  string extends KeysOf<Union>
    ? PathParams
    : Flatten<
        { [Key in KeysOfAll<Union>]: ValueOf<Union, Key> } & {
          [Key in Exclude<KeysOf<Union>, KeysOfAll<Union>>]?: ValueOf<Union, Key>;
        }
      >;

/**
 * The parameters of a pattern, or of a list of them: "/users/:id" has `{ id: string }`, and
 * "/docs/[[...slug]]" has `{ slug?: string[] }`.
 */
export type ParamsOf<Patterns> = Join<
  ParamsOfPattern<Patterns extends readonly (infer Pattern)[] ? Pattern : Patterns>
>;

/** What `buildPath` accepts: numbers too, and anything when the path is not known in advance. */
export type ParamsToBuild<Path extends string> =
  ParamsOf<Path> extends infer Params
    ? {
        [Key in keyof Params]: string[] extends Params[Key]
          ? string extends Params[Key]
            ? string | number | readonly (string | number)[] | undefined
            : readonly (string | number)[] | Extract<Params[Key], undefined>
          : string | number | Extract<Params[Key], undefined>;
      }
    : never;
