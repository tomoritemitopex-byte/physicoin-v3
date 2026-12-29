port module Rounds exposing (main)

import Browser
import Dict exposing (Dict)
import Html exposing (Html, a, button, div, h1, li, p, span, text, ul)
import Html.Attributes exposing (attribute, class, href, style, title, type_)
import Html.Events exposing (onClick)
import Http
import Json.Decode as Decode
import Json.Encode as Encode



-- PORTS


port saveRoundsCache : String -> Cmd msg


port saveLeadersCache : String -> Cmd msg



-- FLAGS


type alias Flags =
    { cachedRounds : List Row
    , cachedLeaders : List Leader
    }


flagsDecoder : Decode.Decoder Flags
flagsDecoder =
    Decode.map2 Flags
        (Decode.oneOf
            [ Decode.field "cachedRounds" (Decode.list rowDecoder)
            , Decode.succeed []
            ]
        )
        (Decode.oneOf
            [ Decode.field "cachedLeaders" (Decode.list leaderDecoder)
            , Decode.succeed []
            ]
        )



-- DATA


type alias Row =
    { number : Int
    , status : String
    , winningScore : Maybe Int
    , winner : Maybe String
    , reward : Maybe String
    , winningTicket : Maybe String
    , prevHash : Maybe String
    , txRoot : Maybe String
    , txCount : Maybe Int
    , latticeOrder : Maybe Int
    }


type alias Leader =
    { nickname : String
    , wins : Int
    , earned : String
    , bestScore : Int
    }


type alias Tx =
    { id : String
    , title : String
    , venue : String
    , eventDate : String
    , status : String
    }


type alias Cell =
    { row : Int
    , col : Int
    , hall : String
    , period : String
    , programme : String
    , level : String
    }


type alias Detail =
    { block : Row
    , txs : List Tx
    , gridHex : Maybe String
    , latticeOrder : Maybe Int
    , latticePreview : List Cell
    }


rowDecoder : Decode.Decoder Row
rowDecoder =
    Decode.map2
        (\head tail ->
            { number = head.number
            , status = head.status
            , winningScore = head.winningScore
            , winner = head.winner
            , reward = head.reward
            , winningTicket = head.winningTicket
            , prevHash = tail.prevHash
            , txRoot = tail.txRoot
            , txCount = tail.txCount
            , latticeOrder = tail.latticeOrder
            }
        )
        (Decode.map6
            (\number status winningScore winner reward winningTicket ->
                { number = number
                , status = status
                , winningScore = winningScore
                , winner = winner
                , reward = reward
                , winningTicket = winningTicket
                }
            )
            (Decode.field "number" Decode.int)
            (Decode.field "status" Decode.string)
            (Decode.maybe (Decode.field "winning_score" Decode.int))
            (Decode.maybe (Decode.field "winner" Decode.string))
            (Decode.maybe (Decode.field "reward" Decode.string))
            (Decode.maybe (Decode.field "winning_ticket" Decode.string))
        )
        (Decode.map4
            (\prevHash txRoot txCount latticeOrder ->
                { prevHash = prevHash
                , txRoot = txRoot
                , txCount = txCount
                , latticeOrder = latticeOrder
                }
            )
            (Decode.maybe (Decode.field "prev_hash" Decode.string))
            (Decode.maybe (Decode.field "tx_root" Decode.string))
            (Decode.maybe (Decode.field "tx_count" Decode.int))
            (Decode.maybe (Decode.field "lattice_order" Decode.int))
        )


leaderDecoder : Decode.Decoder Leader
leaderDecoder =
    Decode.map4 Leader
        (Decode.field "nickname" Decode.string)
        (Decode.field "wins" Decode.int)
        (Decode.field "earned" Decode.string)
        (Decode.field "best_score" Decode.int)


txDecoder : Decode.Decoder Tx
txDecoder =
    Decode.map5 Tx
        (Decode.field "id" Decode.string)
        (Decode.field "title" Decode.string)
        (Decode.field "venue" Decode.string)
        (Decode.field "event_date" Decode.string)
        (Decode.field "status" Decode.string)


cellDecoder : Decode.Decoder Cell
cellDecoder =
    Decode.map6 Cell
        (Decode.field "row" Decode.int)
        (Decode.field "col" Decode.int)
        (Decode.field "hall" Decode.string)
        (Decode.field "period" Decode.string)
        (Decode.field "programme" Decode.string)
        (Decode.field "level" Decode.string)


detailDecoder : Decode.Decoder Detail
detailDecoder =
    Decode.map5 Detail
        (Decode.field "block" rowDecoder)
        (Decode.oneOf
            [ Decode.field "txs" (Decode.list txDecoder)
            , Decode.succeed []
            ]
        )
        (Decode.maybe (Decode.field "grid_hex" Decode.string))
        (Decode.maybe (Decode.field "lattice_order" Decode.int))
        (Decode.oneOf
            [ Decode.maybe (Decode.field "lattice_preview" (Decode.list cellDecoder))
                |> Decode.map (Maybe.withDefault [])
            , Decode.succeed []
            ]
        )



-- MODEL


type alias Model =
    { rounds : List Row
    , leaders : List Leader
    , loading : Bool
    , error : String
    , expanded : Maybe Int
    , details : Dict Int Detail
    , detailLoading : Maybe Int
    , detailErrors : Dict Int String
    }


init : Flags -> ( Model, Cmd Msg )
init flags =
    ( { rounds = flags.cachedRounds
      , leaders = flags.cachedLeaders
      , loading = True
      , error = ""
      , expanded = Nothing
      , details = Dict.empty
      , detailLoading = Nothing
      , detailErrors = Dict.empty
      }
    , Cmd.batch [ loadRounds, loadLeaders ]
    )


loadRounds : Cmd Msg
loadRounds =
    Http.get
        { url = "/api/rounds?limit=30"
        , expect =
            Http.expectStringResponse GotRounds <|
                \response ->
                    case response of
                        Http.GoodStatus_ _ body ->
                            decodeField "rounds" (Decode.list rowDecoder) body

                        _ ->
                            Err (Http.BadBody "Could not load rounds.")
        }


loadLeaders : Cmd Msg
loadLeaders =
    Http.get
        { url = "/api/rounds?view=leaders&limit=10"
        , expect =
            Http.expectStringResponse GotLeaders <|
                \response ->
                    case response of
                        Http.GoodStatus_ _ body ->
                            decodeField "leaders" (Decode.list leaderDecoder) body

                        _ ->
                            Err (Http.BadBody "")
        }


loadDetail : Int -> Cmd Msg
loadDetail n =
    Http.get
        { url = "/api/rounds?round=" ++ String.fromInt n
        , expect =
            Http.expectStringResponse (GotDetail n) <|
                \response ->
                    case response of
                        Http.GoodStatus_ _ body ->
                            decodeField "block" detailBlockDecoder body

                        _ ->
                            Err (Http.BadBody "Could not load block.")
        }


decodeField : String -> Decode.Decoder a -> String -> Result Http.Error a
decodeField fieldName decoder body =
    case Decode.decodeString (Decode.field "ok" Decode.bool) body of
        Ok True ->
            case Decode.decodeString (Decode.field fieldName decoder) body of
                Ok value ->
                    Ok value

                Err e ->
                    Err (Http.BadBody (Decode.errorToString e))

        _ ->
            Err (Http.BadBody "Could not load rounds.")


detailBlockDecoder : Decode.Decoder Detail
detailBlockDecoder =
    detailDecoder



-- UPDATE


type Msg
    = GotRounds (Result Http.Error (List Row))
    | GotLeaders (Result Http.Error (List Leader))
    | RetryRounds
    | Toggle Int
    | GotDetail Int (Result Http.Error Detail)


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        GotRounds (Ok rounds) ->
            ( { model | rounds = rounds, loading = False, error = "" }
            , saveRoundsCache (Encode.encode 0 (Encode.list encodeRow rounds))
            )

        GotRounds (Err httpError) ->
            let
                base =
                    case httpError of
                        Http.BadBody message ->
                            message

                        _ ->
                            "Could not load rounds."

                suffix =
                    if List.isEmpty model.rounds then
                        ""

                    else
                        " — showing cached chain."
            in
            ( { model | loading = False, error = base ++ suffix }, Cmd.none )

        GotLeaders (Ok leaders) ->
            ( { model | leaders = leaders }
            , saveLeadersCache (Encode.encode 0 (Encode.list encodeLeader leaders))
            )

        GotLeaders _ ->
            ( model, Cmd.none )

        RetryRounds ->
            ( { model | loading = True, error = "" }, Cmd.batch [ loadRounds, loadLeaders ] )

        Toggle n ->
            case model.expanded of
                Just current ->
                    if current == n then
                        ( { model | expanded = Nothing }, Cmd.none )

                    else
                        toggleTo model n

                Nothing ->
                    toggleTo model n

        GotDetail n (Ok detail) ->
            ( { model
                | details = Dict.insert n detail model.details
                , detailLoading = Nothing
                , detailErrors = Dict.remove n model.detailErrors
                , rounds =
                    List.map
                        (\row ->
                            if row.number == n then
                                { row
                                    | prevHash = orElse detail.block.prevHash row.prevHash
                                    , winningTicket = orElse detail.block.winningTicket row.winningTicket
                                    , txRoot = orElse detail.block.txRoot row.txRoot
                                    , txCount = orElse detail.block.txCount row.txCount
                                }

                            else
                                row
                        )
                        model.rounds
              }
            , Cmd.none
            )

        GotDetail n (Err httpError) ->
            let
                message =
                    case httpError of
                        Http.BadBody m ->
                            if m == "Could not load rounds." then
                                "Could not load block."

                            else
                                m

                        _ ->
                            "Could not load block."
            in
            ( { model
                | detailLoading = Nothing
                , detailErrors = Dict.insert n message model.detailErrors
              }
            , Cmd.none
            )


toggleTo : Model -> Int -> ( Model, Cmd Msg )
toggleTo model n =
    if Dict.member n model.details then
        ( { model | expanded = Just n }, Cmd.none )

    else
        ( { model | expanded = Just n, detailLoading = Just n, detailErrors = Dict.remove n model.detailErrors }
        , loadDetail n
        )


orElse : Maybe a -> Maybe a -> Maybe a
orElse first second =
    case first of
        Just _ ->
            first

        Nothing ->
            second



-- ENCODE


encodeMaybeString : Maybe String -> Encode.Value
encodeMaybeString =
    Maybe.map Encode.string >> Maybe.withDefault Encode.null


encodeMaybeInt : Maybe Int -> Encode.Value
encodeMaybeInt =
    Maybe.map Encode.int >> Maybe.withDefault Encode.null


encodeRow : Row -> Encode.Value
encodeRow row =
    Encode.object
        [ ( "number", Encode.int row.number )
        , ( "status", Encode.string row.status )
        , ( "winning_score", encodeMaybeInt row.winningScore )
        , ( "winner", encodeMaybeString row.winner )
        , ( "reward", encodeMaybeString row.reward )
        , ( "winning_ticket", encodeMaybeString row.winningTicket )
        , ( "prev_hash", encodeMaybeString row.prevHash )
        , ( "tx_root", encodeMaybeString row.txRoot )
        , ( "tx_count", encodeMaybeInt row.txCount )
        , ( "lattice_order", encodeMaybeInt row.latticeOrder )
        ]


encodeLeader : Leader -> Encode.Value
encodeLeader leader =
    Encode.object
        [ ( "nickname", Encode.string leader.nickname )
        , ( "wins", Encode.int leader.wins )
        , ( "earned", Encode.string leader.earned )
        , ( "best_score", Encode.int leader.bestScore )
        ]



-- VIEW


shortHex : Maybe String -> Int -> Int -> String
shortHex maybeHash head tail =
    case maybeHash of
        Nothing ->
            "—"

        Just h ->
            if h == "GENESIS" then
                "GENESIS"

            else
                let
                    s =
                        String.toLower h
                in
                if String.length s <= head + tail + 1 then
                    s

                else
                    String.slice 0 head s ++ "…" ++ String.slice (String.length s - tail) (String.length s) s


scoreText : Maybe Int -> String
scoreText maybeScore =
    case maybeScore of
        Just score ->
            "score " ++ String.fromInt score

        Nothing ->
            "—"


view : Model -> Html Msg
view model =
    div [ class "mx-auto max-w-2xl px-4 py-8 pb-24 text-ink" ]
        ([ p [ class "kicker text-brick" ] [ text "the ledger" ]
         , h1 [ class "mt-2 text-4xl sm:text-5xl" ] [ text "ROUND HISTORY." ]
         , p [ class "mt-1 text-sm text-ink/60" ]
            [ text "Every block locks timetable slips. Mining mints the timetable — chain, grid, and txs together. Tap any row to see "
            , span [ class "font-mono text-[11px]" ] [ text "prev_hash → winning_ticket" ]
            , text " + "
            , span [ class "font-mono text-[11px]" ] [ text "tx_root" ]
            , text "."
            ]
         ]
            ++ (if not (List.isEmpty model.leaders) then
                    [ div [ class "brutal-card mt-4 p-4" ]
                        ([ p [ class "font-mono text-[11px] uppercase tracking-widest text-ink/65" ] [ text "Leaderboard" ] ]
                            ++ List.indexedMap leaderLine model.leaders
                        )
                    ]

                else
                    []
               )
            ++ (if model.loading then
                    [ div [ class "mt-4 space-y-2" ]
                        [ div [ class "h-[52px] animate-pulse rounded-xl bg-ink/5" ] []
                        , div [ class "h-[52px] animate-pulse rounded-xl bg-ink/5" ] []
                        , div [ class "h-[52px] animate-pulse rounded-xl bg-ink/5" ] []
                        ]
                    ]

                else if model.error /= "" && List.isEmpty model.rounds then
                    [ div [ class "mt-4 rounded-xl border border-brick/20 bg-brick/5 px-3 py-3 font-mono text-xs text-brick" ]
                        [ text model.error
                        , button [ onClick RetryRounds, class "ml-2 font-bold underline" ] [ text "Retry" ]
                        ]
                    ]

                else
                    [ if model.error /= "" then
                        p [ class "mt-2 font-mono text-[11px] text-amber-700" ] [ text model.error ]

                      else
                        text ""
                    , div [ class "mt-4 space-y-2" ]
                        ((List.map (roundRowView model) model.rounds)
                            ++ (if List.isEmpty model.rounds then
                                    [ p [ class "text-sm text-ink/65" ] [ text "No rounds yet." ] ]

                                else
                                    []
                               )
                        )
                    ]
               )
        )


leaderLine : Int -> Leader -> Html msg
leaderLine index leader =
    div [ class "mt-1 flex items-center justify-between font-mono text-xs" ]
        [ span [ class "font-black" ]
            [ text (String.fromInt (index + 1) ++ ". @" ++ leader.nickname) ]
        , span []
            [ text
                (String.fromInt leader.wins
                    ++ " wins · +"
                    ++ leader.earned
                    ++ " · best "
                    ++ String.fromInt leader.bestScore
                )
            ]
        ]


roundRowView : Model -> Row -> Html Msg
roundRowView model row =
    let
        isOpen =
            model.expanded == Just row.number
    in
    div
        [ class
            ("overflow-hidden border-[3px] border-ink bg-paper-2 "
                ++ (if isOpen then "shadow-brutal" else "shadow-brutal-sm")
            )
        ]
        [ button
            [ onClick (Toggle row.number)
            , class "flex w-full items-center justify-between gap-2 px-3 py-3 text-left font-mono text-xs"
            , attribute "aria-expanded"
                (if isOpen then
                    "true"

                 else
                    "false"
                )
            , type_ "button"
            ]
            [ span [ class "flex items-center gap-2" ]
                [ span
                    [ class
                        ("grid h-5 w-5 place-items-center rounded-full text-[10px] font-black "
                            ++ (if isOpen then "bg-ink text-ink-2" else "bg-sky/20 text-ink/60")
                        )
                    ]
                    [ text
                        (if isOpen then
                            "−"

                         else
                            "+"
                        )
                    ]
                , span [ class "font-black" ] [ text ("#" ++ String.fromInt row.number) ]
                , span
                    [ class
                        ("hidden rounded-full px-1.5 py-0.5 text-[10px] font-bold sm:inline "
                            ++ (if row.status == "closed" then
                                    "bg-emerald-50 text-emerald-700"

                                else
                                    "bg-sky/20 text-ink/60"
                               )
                        )
                    ]
                    [ text
                        (if row.status == "closed" then
                            case row.winner of
                                Just nickname ->
                                    "@" ++ nickname

                                Nothing ->
                                    "empty"

                         else
                            "open…"
                        )
                    ]
                ]
            , span [ class "hidden sm:inline" ] [ text (scoreText row.winningScore) ]
            , span [ class "font-bold" ]
                [ text ("+" ++ Maybe.withDefault "" row.reward) ]
            , span
                [ class "hidden text-ink/60 sm:inline"
                , title (Maybe.withDefault "" row.prevHash)
                ]
                [ text
                    (case row.prevHash of
                        Just _ ->
                            shortHex row.prevHash 6 4

                        Nothing ->
                            ""
                    )
                ]
            , span [ class "text-ink/30" ]
                [ text
                    (if isOpen then
                        "▴"

                     else
                        "▾"
                    )
                ]
            ]
        , if isOpen then
            detailView model row

          else
            text ""
        ]


detailView : Model -> Row -> Html Msg
detailView model row =
    let
        n =
            row.number
    in
    div [ class "border-t-[3px] border-ink bg-paper px-3 py-3" ]
        (if model.detailLoading == Just n then
            [ div [ class "space-y-2 py-2" ]
                [ div [ class "h-4 animate-pulse rounded bg-ink/5" ] []
                , div [ class "h-20 animate-pulse rounded bg-ink/5" ] []
                ]
            ]

         else
            case Dict.get n model.detailErrors of
                Just err ->
                    [ div [ class "rounded-xl border border-brick/20 bg-paper-2 px-3 py-2 font-mono text-xs text-brick" ]
                        [ text err
                        , button [ onClick (Toggle n), class "ml-2 font-bold underline" ] [ text "Retry" ]
                        ]
                    ]

                Nothing ->
                    case Dict.get n model.details of
                        Just detail ->
                            detailBodyView detail

                        Nothing ->
                            []
        )


detailBodyView : Detail -> List (Html Msg)
detailBodyView detail =
    let
        block =
            detail.block

        order =
            orElse detail.latticeOrder block.latticeOrder

        orderText =
            case order of
                Just o ->
                    String.fromInt o

                Nothing ->
                    "—"
    in
    [ div [ class "rounded-xl border border-ink/10 bg-paper-2 p-3" ]
        [ p [ class "font-mono text-[10px] font-bold uppercase tracking-widest text-ink/60" ]
            [ text "Chain linkage · one glance" ]
        , div [ class "mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[11px]" ]
            [ span
                [ class "rounded-full border border-sky/30 bg-sky/10 px-2 py-1 font-bold"
                , title (Maybe.withDefault "" block.prevHash)
                ]
                [ text ("prev " ++ shortHex block.prevHash 8 6) ]
            , span [ class "font-black text-accent" ] [ text "→" ]
            , span
                [ class "rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 font-bold"
                , title (Maybe.withDefault "" block.winningTicket)
                ]
                [ text
                    ("ticket "
                        ++ (case block.winningTicket of
                                Just _ ->
                                    shortHex block.winningTicket 8 6

                                Nothing ->
                                    "— (empty/header only)"
                           )
                    )
                ]
            , span [ class "font-black text-accent" ] [ text "→" ]
            , span
                [ class "rounded-full border border-amber-200 bg-amber-50 px-2 py-1 font-bold"
                , title (Maybe.withDefault "" block.txRoot)
                ]
                [ text ("tx_root " ++ shortHex block.txRoot 8 6) ]
            ]
        , div [ class "mt-2 grid grid-cols-2 gap-2 font-mono text-[11px] text-ink/60" ]
            [ span []
                [ text "txs "
                , Html.b [ class "text-ink tabular-nums" ]
                    [ text (String.fromInt (Maybe.withDefault (List.length detail.txs) block.txCount)) ]
                , text " · status "
                , Html.b [ class "text-ink" ] [ text block.status ]
                ]
            , span [ class "text-right" ]
                [ text "order "
                , Html.b [ class "text-ink" ] [ text orderText ]
                , text " · score "
                , Html.b [ class "text-ink" ] [ text (scoreText block.winningScore) ]
                ]
            ]
        ]
    , div [ class "mt-3" ]
        [ p [ class "font-mono text-[10px] font-bold uppercase tracking-widest text-ink/60" ]
            [ text "Txs in this block · up to 12" ]
        , if List.isEmpty detail.txs then
            p [ class "mt-1 rounded-xl border border-dashed border-sky/30 bg-paper-2 px-3 py-3 text-center font-mono text-xs text-ink/65" ]
                [ text "Empty block — still chained (prev → ticket → tx_root), no slips this round." ]

          else
            ul [ class "mt-1 divide-y divide-sky/15 overflow-hidden rounded-xl border border-sky/20 bg-paper-2" ]
                (List.map txLine detail.txs)
        ]
    , div [ class "mt-3" ]
        [ p [ class "font-mono text-[10px] font-bold uppercase tracking-widest text-ink/60" ]
            [ text "Lattice grid preview · winner's timetable" ]
        , if not (List.isEmpty detail.latticePreview) then
            div []
                [ div
                    [ class "mt-1 grid gap-1 rounded-xl border border-ink/10 bg-paper-2 p-2"
                    , style "grid-template-columns" ("repeat(" ++ String.fromInt (previewColumns detail.latticePreview) ++ ", minmax(0, 1fr))")
                    ]
                    (List.map previewCell (List.take 36 detail.latticePreview))
                , p [ class "mt-1 font-mono text-[10px] text-ink/60" ]
                    [ text
                        ("v"
                            ++ String.fromInt block.number
                            ++ " · "
                            ++ String.fromInt (List.length detail.latticePreview)
                            ++ " cells · ticket "
                            ++ (case block.winningTicket of
                                    Just _ ->
                                        shortHex block.winningTicket 10 6

                                    Nothing ->
                                        "—"
                               )
                        )
                    ]
                ]

          else
            case detail.gridHex of
                Just hex ->
                    gridHexView hex order block.number

                Nothing ->
                    p [ class "mt-1 rounded-xl border border-dashed border-sky/30 bg-paper-2 px-3 py-3 text-center font-mono text-xs text-ink/65" ]
                        [ text "This block closed empty — no timetable was recorded in it. "
                        , a [ href "/app/schedule", class "font-bold text-accent underline" ]
                            [ text "See the current timetable →" ]
                        ]
        ]
    ]


previewColumns : List Cell -> Int
previewColumns cells =
    let
        n =
            List.length cells
    in
    if n == 0 then
        6

    else
        max 1 (Basics.round (sqrt (toFloat n)))


previewCell : Cell -> Html msg
previewCell cell =
    div
        [ class "rounded-lg border border-sky/20 bg-paper px-1 py-1.5 text-center"
        , attribute "data-cell" (String.fromInt cell.row ++ "-" ++ String.fromInt cell.col)
        ]
        [ p [ class "font-mono text-[8px] leading-none text-ink/60" ] [ text cell.period ]
        , p [ class "font-display text-[11px] font-bold leading-none" ] [ text cell.hall ]
        , p [ class "truncate font-mono text-[8px] leading-none text-ink/65" ] [ text cell.level ]
        ]


txLine : Tx -> Html msg
txLine tx =
    li [ class "flex items-center justify-between gap-3 px-3 py-2 font-mono text-xs" ]
        [ span [ class "truncate" ]
            [ span [ class "font-bold text-ink" ] [ text tx.venue ]
            , span [ class "text-ink/60" ] [ text (" · " ++ tx.title) ]
            ]
        , span [ class "shrink-0 text-ink/60" ]
            [ text (String.slice 0 10 tx.eventDate ++ " · " ++ tx.status) ]
        ]


gridHexView : String -> Maybe Int -> Int -> Html msg
gridHexView hex maybeOrder blockNumber =
    let
        order =
            Maybe.withDefault 6 maybeOrder

        chars =
            String.toList hex
                |> List.take (order * order * 2)
    in
    div [ class "mt-1 rounded-xl border border-sky/20 bg-paper-2 p-3" ]
        [ div
            [ class "grid gap-0.5"
            , style "grid-template-columns" ("repeat(" ++ String.fromInt order ++ ", minmax(0, 1fr))")
            ]
            (List.indexedMap
                (\i ch ->
                    div
                        [ class "grid h-7 place-items-center rounded bg-paper font-mono text-[10px] font-bold text-ink/70"
                        , attribute "data-ix" (String.fromInt i)
                        ]
                        [ text (String.fromChar (Char.toUpper ch)) ]
                )
                chars
            )
        , p [ class "mt-2 font-mono text-[10px] text-ink/60" ]
            [ text
                ("raw nibble grid · "
                    ++ String.fromInt order
                    ++ "×"
                    ++ String.fromInt order
                    ++ " · block "
                    ++ String.fromInt blockNumber
                )
            ]
        ]



-- SUBSCRIPTIONS


subscriptions : Model -> Sub Msg
subscriptions _ =
    Sub.none



-- MAIN


main : Program Flags Model Msg
main =
    Browser.element
        { init = init
        , view = view
        , update = update
        , subscriptions = subscriptions
        }
