"use client"

import { useEffect, useMemo, useState } from "react"
import {
  Banknote,
  CalendarDays,
  Drumstick,
  PackageCheck,
  PackageMinus,
  PackageOpen,
  Plus,
  ReceiptText,
  RotateCcw,
  Scale,
  ShoppingBag,
  Trash2,
  TrendingUp,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

type SaleItem = {
  id: string
  name: string
  category: string
  unit: SaleUnit
  carriedQty: number
  returnedQty: number
  pricePerUnit: number
}

type SaleUnit = "kg" | "cai"
type NumberField = keyof Pick<SaleItem, "carriedQty" | "returnedQty" | "pricePerUnit">
type QuantityField = "carriedQty" | "soldQty" | "returnedQty"

type StoredSaleItem = Partial<SaleItem> & {
  carriedKg?: number
  soldKg?: number
  pricePerKg?: number
}

const STORAGE_KEY = "daily-food-sales-v1"
const pieceItemIds = new Set(["dui-ga", "canh-ga", "ma-ga"])
const itemOrder = ["khoai-lang", "khoai-tay", "ga-vien", "toboki", "dui-ga", "canh-ga", "ma-ga"]
const itemOrderRank = new Map(itemOrder.map((id, index) => [id, index]))

const defaultItems: SaleItem[] = [
  {
    id: "khoai-lang",
    name: "Khoai lang",
    category: "Khoai",
    unit: "kg",
    carriedQty: 1,
    returnedQty: 0.2,
    pricePerUnit: 35000,
  },
  {
    id: "khoai-tay",
    name: "Khoai tây",
    category: "Khoai",
    unit: "kg",
    carriedQty: 0,
    returnedQty: 0,
    pricePerUnit: 40000,
  },
  {
    id: "ga-vien",
    name: "Gà viên",
    category: "Gà",
    unit: "kg",
    carriedQty: 0,
    returnedQty: 0,
    pricePerUnit: 60000,
  },
  {
    id: "toboki",
    name: "Toboki",
    category: "Món nóng",
    unit: "kg",
    carriedQty: 0,
    returnedQty: 0,
    pricePerUnit: 50000,
  },
  {
    id: "dui-ga",
    name: "Đùi gà",
    category: "Gà",
    unit: "cai",
    carriedQty: 0,
    returnedQty: 0,
    pricePerUnit: 0,
  },
  {
    id: "canh-ga",
    name: "Cánh gà",
    category: "Gà",
    unit: "cai",
    carriedQty: 0,
    returnedQty: 0,
    pricePerUnit: 0,
  },
  {
    id: "ma-ga",
    name: "Má gà",
    category: "Gà",
    unit: "cai",
    carriedQty: 0,
    returnedQty: 0,
    pricePerUnit: 0,
  },
]

function createDefaultItems() {
  return defaultItems.map((item) => ({ ...item }))
}

function sortItemsByUnit(items: SaleItem[]) {
  return [...items].sort((first, second) => {
    if (first.unit !== second.unit) {
      return first.unit === "kg" ? -1 : 1
    }

    const firstRank = itemOrderRank.get(first.id) ?? Number.MAX_SAFE_INTEGER
    const secondRank = itemOrderRank.get(second.id) ?? Number.MAX_SAFE_INTEGER

    if (firstRank !== secondRank) {
      return firstRank - secondRank
    }

    return first.name.localeCompare(second.name, "vi")
  })
}

function todayKey() {
  const now = new Date()
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)

  return localDate.toISOString().slice(0, 10)
}

function parsePositiveNumber(value: string) {
  const parsed = Number.parseFloat(value.replace(",", "."))

  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0
  }

  return parsed
}

function safeNumber(value: number | undefined) {
  return Number.isFinite(value) && value && value > 0 ? value : 0
}

function unitForItem(id: string | undefined, unit: SaleUnit | undefined) {
  if (unit) {
    return unit
  }

  return id && pieceItemIds.has(id) ? "cai" : "kg"
}

function inferLegacyReturnedQty(item: StoredSaleItem, carriedQty: number) {
  if (item.id === "khoai-lang" && carriedQty === 1 && item.soldKg === 0.8) {
    return 0.2
  }

  return safeNumber(item.soldKg)
}

function normalizeStoredItem(item: StoredSaleItem): SaleItem {
  const carriedQty = safeNumber(item.carriedQty ?? item.carriedKg)

  return {
    id: item.id ?? `mon-${Date.now()}`,
    name: item.name ?? "Món thêm",
    category: item.category ?? "Món thêm",
    unit: unitForItem(item.id, item.unit),
    carriedQty,
    returnedQty:
      item.returnedQty !== undefined ? safeNumber(item.returnedQty) : inferLegacyReturnedQty(item, carriedQty),
    pricePerUnit: safeNumber(item.pricePerUnit ?? item.pricePerKg),
  }
}

function cleanNumberInput(value: string) {
  let hasSeparator = false

  return value
    .replace(/\s/g, "")
    .split("")
    .filter((character) => {
      if (/\d/.test(character)) {
        return true
      }

      if ((character === "." || character === ",") && !hasSeparator) {
        hasSeparator = true
        return true
      }

      return false
    })
    .join("")
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value)
}

function formatNumber(value: number) {
  return value.toLocaleString("vi-VN", {
    maximumFractionDigits: 2,
  })
}

function formatQuantity(value: number, unit: SaleUnit) {
  return `${value.toLocaleString("vi-VN", {
    maximumFractionDigits: 2,
  })} ${unit === "kg" ? "kg" : "cái"}`
}

function formatLang(value: number) {
  return `${(value * 10).toLocaleString("vi-VN", {
    maximumFractionDigits: 1,
  })} lạng`
}

function formatQuantityNote(value: number, unit: SaleUnit) {
  return unit === "kg" ? formatLang(value) : ""
}

function formatQuantitySummary(
  byUnit: Record<SaleUnit, Record<QuantityField, number>>,
  field: QuantityField,
) {
  const parts = (["kg", "cai"] as SaleUnit[])
    .map((unit) => byUnit[unit][field] > 0 ? formatQuantity(byUnit[unit][field], unit) : null)
    .filter(Boolean)

  return parts.length ? parts.join(" · ") : "0"
}

function soldQtyForItem(item: SaleItem) {
  return Math.max(item.carriedQty - item.returnedQty, 0)
}

function numberInputValue(value: number) {
  return value === 0 ? "" : String(value)
}

function numberInputKey(id: string, field: NumberField) {
  return `${id}:${field}`
}

function readStore() {
  if (typeof window === "undefined") {
    return {}
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as Record<string, StoredSaleItem[]>) : {}

    return Object.fromEntries(
      Object.entries(parsed).map(([day, dayItems]) => [
        day,
        Array.isArray(dayItems) ? sortItemsByUnit(dayItems.map(normalizeStoredItem)) : createDefaultItems(),
      ]),
    ) as Record<string, SaleItem[]>
  } catch {
    return {}
  }
}

export default function DailySalesDashboard() {
  const [saleDate, setSaleDate] = useState(todayKey)
  const [items, setItems] = useState<SaleItem[]>(createDefaultItems)
  const [newItemName, setNewItemName] = useState("")
  const [savedDays, setSavedDays] = useState<string[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [numberDrafts, setNumberDrafts] = useState<Record<string, string>>({})

  useEffect(() => {
    const store = readStore()
    setItems(store[saleDate] ?? createDefaultItems())
    setSavedDays(Object.keys(store).sort().reverse())
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) {
      return
    }

    const store = readStore()
    setItems(store[saleDate] ?? createDefaultItems())
    setNumberDrafts({})
  }, [hydrated, saleDate])

  useEffect(() => {
    if (!hydrated) {
      return
    }

    const store = readStore()
    store[saleDate] = items
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
    setSavedDays(Object.keys(store).sort().reverse())
  }, [hydrated, items, saleDate])

  const totals = useMemo(() => {
    return items.reduce(
      (summary, item) => {
        const soldQty = soldQtyForItem(item)
        const revenue = soldQty * item.pricePerUnit
        const unitSummary = summary.byUnit[item.unit]

        return {
          revenue: summary.revenue + revenue,
          totalCarriedQty: summary.totalCarriedQty + item.carriedQty,
          totalSoldQty: summary.totalSoldQty + soldQty,
          byUnit: {
            ...summary.byUnit,
            [item.unit]: {
              carriedQty: unitSummary.carriedQty + item.carriedQty,
              soldQty: unitSummary.soldQty + soldQty,
              returnedQty: unitSummary.returnedQty + item.returnedQty,
            },
          },
        }
      },
      {
        revenue: 0,
        totalCarriedQty: 0,
        totalSoldQty: 0,
        byUnit: {
          kg: { carriedQty: 0, soldQty: 0, returnedQty: 0 },
          cai: { carriedQty: 0, soldQty: 0, returnedQty: 0 },
        },
      },
    )
  }, [items])

  const soldRate =
    totals.totalCarriedQty === 0 ? 0 : Math.round((totals.totalSoldQty / totals.totalCarriedQty) * 100)

  const chartData = useMemo(
    () =>
      items.map((item) => ({
        name: item.name,
        doanhThu: soldQtyForItem(item) * item.pricePerUnit,
      })),
    [items],
  )

  const bestSeller = useMemo(() => {
    return [...items].sort((a, b) => soldQtyForItem(b) * b.pricePerUnit - soldQtyForItem(a) * a.pricePerUnit)[0]
  }, [items])

  function getNumberInputValue(item: SaleItem, field: NumberField) {
    const key = numberInputKey(item.id, field)

    return numberDrafts[key] ?? numberInputValue(item[field])
  }

  function updateItem(id: string, field: NumberField, value: string) {
    const cleanValue = cleanNumberInput(value)

    setNumberDrafts((current) => ({
      ...current,
      [numberInputKey(id, field)]: cleanValue,
    }))

    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              [field]: parsePositiveNumber(cleanValue),
            }
          : item,
      ),
    )
  }

  function finishNumberInput(id: string, field: NumberField) {
    const key = numberInputKey(id, field)

    setNumberDrafts((current) => {
      if (!(key in current)) {
        return current
      }

      const { [key]: _finished, ...rest } = current
      return rest
    })
  }

  function addItem() {
    const name = newItemName.trim()

    if (!name) {
      return
    }

    setItems((current) =>
      sortItemsByUnit([
        ...current,
        {
          id: `${name.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`,
          name,
          category: "Món thêm",
          unit: "kg",
          carriedQty: 0,
          returnedQty: 0,
          pricePerUnit: 0,
        },
      ]),
    )
    setNewItemName("")
  }

  function removeItem(id: string) {
    setItems((current) => current.filter((item) => item.id !== id))
  }

  function clearQuantities() {
    setItems((current) =>
      current.map((item) => ({
        ...item,
        carriedQty: 0,
        returnedQty: 0,
      })),
    )
  }

  return (
    <div className="min-h-screen bg-neutral-100 text-neutral-950">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm">
              <Drumstick className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-neutral-500">Quầy đồ chiên</p>
              <h1 className="text-2xl font-semibold tracking-normal text-neutral-950">Sổ bán hàng trong ngày</h1>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="grid gap-1.5">
              <Label htmlFor="sale-date" className="text-xs font-medium uppercase text-neutral-500">
                Ngày bán
              </Label>
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <Input
                  id="sale-date"
                  type="date"
                  value={saleDate}
                  onChange={(event) => setSaleDate(event.target.value)}
                  className="h-11 w-full min-w-48 bg-white pl-10 sm:w-48"
                />
              </div>
            </div>

            <Button variant="outline" className="h-11 bg-white" onClick={clearQuantities}>
              <RotateCcw className="h-4 w-4" />
              Xóa lượng
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="border-neutral-200 bg-white shadow-none">
            <CardContent className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                  <Banknote className="h-5 w-5" />
                </div>
                <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                  {soldRate}%
                </Badge>
              </div>
              <p className="text-sm font-medium text-neutral-500">Doanh thu</p>
              <p className="mt-1 text-2xl font-semibold text-neutral-950">{formatCurrency(totals.revenue)}</p>
            </CardContent>
          </Card>

          <Card className="border-neutral-200 bg-white shadow-none">
            <CardContent className="p-5">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-neutral-500">Mang đi</p>
              <p className="mt-1 text-2xl font-semibold text-neutral-950">
                {formatQuantitySummary(totals.byUnit, "carriedQty")}
              </p>
            </CardContent>
          </Card>

          <Card className="border-neutral-200 bg-white shadow-none">
            <CardContent className="p-5">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <Scale className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-neutral-500">Bán được</p>
              <p className="mt-1 text-2xl font-semibold text-neutral-950">
                {formatQuantitySummary(totals.byUnit, "soldQty")}
              </p>
            </CardContent>
          </Card>

          <Card className="border-neutral-200 bg-white shadow-none">
            <CardContent className="p-5">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
                <PackageMinus className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-neutral-500">Mang về</p>
              <p className="mt-1 text-2xl font-semibold text-neutral-950">
                {formatQuantitySummary(totals.byUnit, "returnedQty")}
              </p>
            </CardContent>
          </Card>
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <Card className="border-neutral-200 bg-white shadow-none">
            <CardHeader className="border-b border-neutral-200 p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <CardTitle className="text-lg font-semibold tracking-normal text-neutral-950">
                    Bảng nhập số lượng
                  </CardTitle>
                  <p className="mt-1 text-sm text-neutral-500">
                    Khoai và món cân nhập theo kg. Đùi gà, cánh gà, má gà nhập theo cái.
                  </p>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="grid gap-1.5">
                    <Label htmlFor="new-item" className="text-xs font-medium uppercase text-neutral-500">
                      Thêm món
                    </Label>
                    <Input
                      id="new-item"
                      value={newItemName}
                      onChange={(event) => setNewItemName(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          addItem()
                        }
                      }}
                      placeholder="Tên món"
                      className="h-10 bg-white sm:w-48"
                    />
                  </div>
                  <Button className="h-10 bg-neutral-950 text-white hover:bg-neutral-800" onClick={addItem}>
                    <Plus className="h-4 w-4" />
                    Thêm
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-neutral-50 hover:bg-neutral-50">
                    <TableHead className="min-w-36 px-3 text-neutral-600">Món</TableHead>
                    <TableHead className="min-w-24 px-3 text-neutral-600">Mang đi</TableHead>
                    <TableHead className="min-w-24 px-3 text-neutral-600">Mang về</TableHead>
                    <TableHead className="min-w-24 px-3 text-neutral-600">Bán được</TableHead>
                    <TableHead className="min-w-28 px-3 text-neutral-600">Giá</TableHead>
                    <TableHead className="min-w-28 px-3 text-right text-neutral-600">Thành tiền</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => {
                    const soldQty = soldQtyForItem(item)
                    const revenue = soldQty * item.pricePerUnit
                    const isOverReturned = item.returnedQty > item.carriedQty

                    return (
                      <TableRow key={item.id} className="hover:bg-neutral-50">
                        <TableCell className="px-3">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
                                {item.category === "Gà" ? (
                                  <Drumstick className="h-4 w-4" />
                                ) : (
                                  <PackageOpen className="h-4 w-4" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-neutral-950">{item.name}</p>
                                <p className="truncate text-xs text-neutral-500">
                                  {item.category} · {item.unit === "kg" ? "kg" : "cái"}
                                </p>
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 shrink-0 text-neutral-400 hover:text-red-600"
                              onClick={() => removeItem(item.id)}
                              aria-label={`Xóa ${item.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>

                        <TableCell className="px-3">
                          <Input
                            type="text"
                            inputMode="decimal"
                            value={getNumberInputValue(item, "carriedQty")}
                            onChange={(event) => updateItem(item.id, "carriedQty", event.target.value)}
                            onBlur={() => finishNumberInput(item.id, "carriedQty")}
                            className="h-10 w-20 bg-white"
                          />
                          {item.unit === "kg" && (
                            <p className="mt-1 text-xs text-neutral-500">{formatLang(item.carriedQty)}</p>
                          )}
                        </TableCell>

                        <TableCell className="px-3">
                          <Input
                            type="text"
                            inputMode="decimal"
                            value={getNumberInputValue(item, "returnedQty")}
                            onChange={(event) => updateItem(item.id, "returnedQty", event.target.value)}
                            onBlur={() => finishNumberInput(item.id, "returnedQty")}
                            className="h-10 w-20 bg-white"
                          />
                          {item.unit === "kg" && (
                            <p className="mt-1 text-xs text-neutral-500">{formatLang(item.returnedQty)}</p>
                          )}
                        </TableCell>

                        <TableCell className="px-3">
                          <div className="min-w-24">
                            <p className="font-medium text-neutral-950">{formatQuantity(soldQty, item.unit)}</p>
                            {formatQuantityNote(soldQty, item.unit) && (
                              <p className="text-xs text-neutral-500">{formatQuantityNote(soldQty, item.unit)}</p>
                            )}
                            {isOverReturned && (
                              <Badge className="mt-2 border-red-200 bg-red-50 text-red-700 hover:bg-red-50">
                                Vượt lượng
                              </Badge>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="px-3">
                          <Input
                            type="text"
                            inputMode="numeric"
                            value={getNumberInputValue(item, "pricePerUnit")}
                            onChange={(event) => updateItem(item.id, "pricePerUnit", event.target.value)}
                            onBlur={() => finishNumberInput(item.id, "pricePerUnit")}
                            className="h-10 w-24 bg-white"
                          />
                          <p className="mt-1 text-xs text-neutral-500">/{item.unit === "kg" ? "kg" : "cái"}</p>
                        </TableCell>

                        <TableCell className="px-3 text-right">
                          <p className="font-semibold text-neutral-950">{formatCurrency(revenue)}</p>
                          <p className="text-xs text-neutral-500">{formatQuantity(soldQty, item.unit)}</p>
                        </TableCell>

                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card className="border-neutral-200 bg-white shadow-none">
              <CardHeader className="p-5 pb-3">
                <CardTitle className="flex items-center gap-2 text-lg font-semibold tracking-normal">
                  <ReceiptText className="h-5 w-5 text-neutral-500" />
                  Tổng kết ngày
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 p-5 pt-0">
                <div className="border-b border-neutral-200 pb-4">
                  <p className="text-sm font-medium text-neutral-500">Tiền bán</p>
                  <p className="mt-1 text-3xl font-semibold text-neutral-950">{formatCurrency(totals.revenue)}</p>
                </div>

                <div className="grid grid-cols-2 gap-4 border-b border-neutral-200 pb-4">
                  <div>
                    <p className="text-xs font-medium uppercase text-neutral-500">Tỷ lệ bán</p>
                    <p className="mt-1 text-xl font-semibold">{soldRate}%</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase text-neutral-500">Số món</p>
                    <p className="mt-1 text-xl font-semibold">{items.length}</p>
                  </div>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-neutral-500">
                      <PackageCheck className="h-4 w-4" />
                      Bán được
                    </span>
                    <span className="font-medium text-neutral-950">{formatQuantitySummary(totals.byUnit, "soldQty")}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-neutral-500">
                      <PackageMinus className="h-4 w-4" />
                      Mang về
                    </span>
                    <span className="font-medium text-neutral-950">
                      {formatQuantitySummary(totals.byUnit, "returnedQty")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-neutral-500">
                      <TrendingUp className="h-4 w-4" />
                      Cao nhất
                    </span>
                    <span className="font-medium text-neutral-950">{bestSeller?.name ?? "Chưa có"}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-neutral-200 bg-white shadow-none">
              <CardHeader className="p-5 pb-3">
                <CardTitle className="text-lg font-semibold tracking-normal">Doanh thu theo món</CardTitle>
              </CardHeader>
              <CardContent className="p-5 pt-0">
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                      <CartesianGrid vertical={false} stroke="#e5e5e5" />
                      <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={11} />
                      <YAxis tickLine={false} axisLine={false} fontSize={11} />
                      <Tooltip
                        cursor={{ fill: "#f5f5f5" }}
                        formatter={(value) => formatCurrency(Number(value))}
                        contentStyle={{
                          border: "1px solid #e5e5e5",
                          borderRadius: 8,
                          boxShadow: "none",
                        }}
                      />
                      <Bar dataKey="doanhThu" fill="#059669" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="border-neutral-200 bg-white shadow-none">
              <CardHeader className="p-5 pb-3">
                <CardTitle className="text-lg font-semibold tracking-normal">Ngày đã lưu</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2 p-5 pt-0">
                {savedDays.length === 0 ? (
                  <span className="text-sm text-neutral-500">Chưa có ngày nào</span>
                ) : (
                  savedDays.slice(0, 10).map((day) => (
                    <Button
                      key={day}
                      variant={day === saleDate ? "default" : "outline"}
                      size="sm"
                      className={day === saleDate ? "bg-neutral-950 text-white" : "bg-white"}
                      onClick={() => setSaleDate(day)}
                    >
                      {day}
                    </Button>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </section>
      </main>
    </div>
  )
}
