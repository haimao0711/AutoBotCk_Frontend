import React, { useRef, useContext, useEffect, FC, useState, useCallback } from 'react';
import { useFormik } from 'formik';
import showNotification from '../../components/extras/showNotification';
import Card, { CardBody, CardHeader, CardLabel, CardTitle } from '../../components/bootstrap/Card';
import Input from '@components/bootstrap/forms/Input';

import FormGroup from '@components/bootstrap/forms/FormGroup';
import Spinner from '@components/bootstrap/Spinner';
import Button from '@components/bootstrap/Button';
import Select from '@components/bootstrap/forms/Select';
import USERS from '@common/data/userDummyData';
import Option from '@components/bootstrap/Option';
import PaginationButtons, { PER_COUNT } from '@components/PaginationButtons';

import {
	// useGetAccountVps,
	useGetCreateConfig,
	useGetCreateConfigRun,
	getTemplateConfigApi,
	useGetUpdateApiStock,
} from '@hooks/useGetCreateConfig';
import { useToasts } from 'react-toast-notifications';
import Toasts from '@components/bootstrap/Toasts';
import { authService } from '@services/index';
import styled, { keyframes } from 'styled-components';
import { AddAPhoto, AddBox } from '@components/icon/material-icons';
import SearchStock from '@components/SearchStock';
import Label from '@components/bootstrap/forms/Label';
import FormItem from '@components/FormItem';
import { AccountType, AccountVPS } from '../../type/accounts-type';
interface IOptions {
	isOpen: boolean;
	isBuy: boolean;
	isSell: boolean;
}
interface IFormProps {
	isExistStock: boolean;
	stocks: any;
	isOpen: boolean;
	isBlockBuy: boolean;
	isBlockSell: boolean;
	isOptions: IOptions;
	setIsOpenEdit(...args: unknown[]): unknown;
	setInfo(...args: unknown[]): unknown;
	setIsOpenDelete(...args: unknown[]): unknown;
	setIsOptions(...args: unknown[]): unknown;
	userConfigs: any[];
}

const FLASH_DURATION_MS = 950;

const TRACKED_NUMERIC_FIELDS = [
	'volume_to_buy',
	'level',
	'volume_buy',
	'volume_trade',
	'current_price',
	'aver_price_buy',
	'current_profit',
] as const;

type TrackedField = (typeof TRACKED_NUMERIC_FIELDS)[number];
type FlashDirection = 'up' | 'down';

interface FlashEntry {
	dir: FlashDirection;
	tick: number;
}

const flashUpA = keyframes`
	0% {
		background-color: rgba(0, 230, 118, 0.52);
		box-shadow: 0 0 8px rgba(0, 230, 118, 0.35);
	}
	30% {
		background-color: rgba(0, 230, 118, 0.36);
		box-shadow: 0 0 4px rgba(0, 230, 118, 0.2);
	}
	100% {
		background-color: transparent;
		box-shadow: none;
	}
`;

const flashUpB = keyframes`
	0% {
		background-color: rgba(0, 230, 118, 0.52);
		box-shadow: 0 0 8px rgba(0, 230, 118, 0.35);
	}
	30% {
		background-color: rgba(0, 230, 118, 0.36);
		box-shadow: 0 0 4px rgba(0, 230, 118, 0.2);
	}
	100% {
		background-color: transparent;
		box-shadow: none;
	}
`;

const flashDownA = keyframes`
	0% {
		background-color: rgba(255, 61, 61, 0.52);
		box-shadow: 0 0 8px rgba(255, 61, 61, 0.35);
	}
	30% {
		background-color: rgba(255, 61, 61, 0.36);
		box-shadow: 0 0 4px rgba(255, 61, 61, 0.2);
	}
	100% {
		background-color: transparent;
		box-shadow: none;
	}
`;

const flashDownB = keyframes`
	0% {
		background-color: rgba(255, 61, 61, 0.52);
		box-shadow: 0 0 8px rgba(255, 61, 61, 0.35);
	}
	30% {
		background-color: rgba(255, 61, 61, 0.36);
		box-shadow: 0 0 4px rgba(255, 61, 61, 0.2);
	}
	100% {
		background-color: transparent;
		box-shadow: none;
	}
`;

const FormStyled = styled.div`
	.table-account {
		font-size: 13px;

		th,
		td {
			font-size: 13px;
			vertical-align: middle;
		}

		thead th {
			font-size: 12px;
			font-weight: 700;
			white-space: nowrap;
		}

		tbody th,
		tbody td {
			font-size: 13px;
			font-weight: 600;
		}

		tbody tr th:nth-child(2) span {
			font-size: 14px;
			font-weight: 700;
		}

		input {
			font-size: 13px;
		}

		.flash-up-a {
			animation: ${flashUpA} ${FLASH_DURATION_MS}ms ease-out;
		}

		.flash-up-b {
			animation: ${flashUpB} ${FLASH_DURATION_MS}ms ease-out;
		}

		.flash-down-a {
			animation: ${flashDownA} ${FLASH_DURATION_MS}ms ease-out;
		}

		.flash-down-b {
			animation: ${flashDownB} ${FLASH_DURATION_MS}ms ease-out;
		}

		.value-flash {
			display: inline-block;
			padding: 2px 7px;
			border-radius: 4px;
			line-height: 1.35;
		}

		.header-percent-flash {
			display: inline-block;
			border-radius: 4px;
			padding: 1px 4px;
		}
	}
`;

const StyledToggleButton = styled(Button)`
	transition: all 0.2s ease-in-out;
	position: relative;
	overflow: hidden;

	&:hover {
		filter: brightness(1.25); /* Brighten significantly */
		box-shadow: 0 0 5px rgba(0, 0, 0, 0.2);
		z-index: 1;
	}

	&:active {
		filter: brightness(0.9);
	}
`;

export const times = ['M1', 'M5', 'M15', 'H1', 'D1', 'W1'];
export const times_second = ['OFF', 'M1', 'M5', 'M15', 'H1', 'D1', 'W1'];
const CHECK_ALL_OBJECT: { [key: string]: boolean } = {
	statusList: true,
	provinceList: true,
	districtList: true,
	wardList: true,
	employeeList: true,
	approveStatusList: true,
	priceQuotationList: true,
	priceGroupList: true,
};

const Form: FC<IFormProps> = ({
	isExistStock,
	setIsOpenEdit,
	isOpen,
	stocks,
	isBlockBuy,
	isBlockSell,
	setInfo,
	setIsOpenDelete,
	isOptions,
	setIsOptions,
	userConfigs,
}) => {
	const { addToast } = useToasts();
	const createConfig = useGetCreateConfig();
	const createConfigRun = useGetCreateConfigRun();

	const [isLoading, setIsLoading] = useState<boolean>(false);
	const [isLoadingStatus, setIsLoadingStatus] = useState<boolean>(false);
	const [accountsVps, setAccountVps] = useState<AccountType[] | any[]>([]);
	const [arrayStocks, setArrayStocks] = useState<any[]>([]);
	const [isEdit, setIsEdit] = useState<any>();
	// const getAccountVps = useGetAccountVps();
	const [currentId, setCurrentId] = useState<any>();
	const [currentChart, setCurrentChart] = useState('M1');
	const [currentChartTrading, setCurrentChartTrading] = useState('M1');
	// const [balance, setBalance] = useState<any>(0);
	const [activeAdd, setActiveAdd] = useState<any>(false);
	const [searchType, setSearchType] = useState('symbol');
	const [searchKey, setSearchKey] = useState<string>();
	const [isSearch, setIsSearch] = useState(false);
	const [arrStocksOrigin, setArrayStocksOrigin] = useState<any[]>([]);
	const [currentPage, setCurrentPage] = useState<number>(1);
	const [perPage, setPerPage] = useState<number>(PER_COUNT['10']);
	const [arrConfig, setArrayConfig] = useState<any>([]);
	const [arrRender, setArrayRender] = useState<any[]>([]);
	const [arrSearch, setArraySearch] = useState<any[]>([]);
	const [amountBuy, setAmountBuy] = useState('');
	const [keyStockSearch, setKeyStockSearch] = useState('');
	const [isTemplate, setIsTemplate] = useState(false);
	const [percentTrade, setPercentTrade] = useState(0);
	const [percentBuy, setPercentBuy] = useState(0);
	const [sortKey, setSortKey] = useState<string>('stock_name');
	const sortKeyRef = useRef(sortKey);

	// Cập nhật sortKeyRef mỗi khi sortKey thay đổi
	useEffect(() => {
		sortKeyRef.current = sortKey;
	}, [sortKey]);

	const handleSearch = () => {
		setCurrentPage(1);
		const newArr = arrConfig?.filter(function (item: any) {
			if (searchType === 'symbol') {
				console.log('Tìm theo mã cổ phiếu (symbol):', keyStockSearch);
				return (
					item?.account_vps
						?.toString()
						.toLocaleLowerCase()
						.includes(keyStockSearch && keyStockSearch?.toLocaleLowerCase()) ||
					item?.stock_name
						?.toString()
						.toLocaleLowerCase()
						.includes(keyStockSearch && keyStockSearch.toLocaleLowerCase())
				);
			} else if (searchType === 'volume') {
				return item?.volume_to_buy == keyStockSearch;
			} else if (searchType === 'level') {
				return item?.level == keyStockSearch;
			} else if (searchType === 'is_buy_hand') {
				return !!item?.is_buy_hand;
			}
		});
		setArraySearch(newArr);
		setArrayRender(newArr?.slice(0, perPage));
		setIsSearch(true);
	};
	const handleRefresh = () => {
		setKeyStockSearch('');
		setSearchType('symbol');
		setIsSearch(false);
		setArraySearch([]);
		setArrayRender(arrConfig?.slice(0, perPage));
	};
	const updateConfig = useGetUpdateApiStock();
	// Xử lý sắp xếp
	const sortArrHandle = (arr: any, sortKey: string) => {
		if (!Array.isArray(arr)) return [];
		const sorted = [...arr];
		sorted.sort((a, b) => {
			const valA = a[sortKey];
			const valB = b[sortKey];
			if (sortKey === 'stock_name') {
				return String(valA).localeCompare(String(valB), 'vi', { sensitivity: 'base' });
			}

			if (['level', 'current_price'].includes(sortKey)) {
				return Number(valA) - Number(valB);
			}

			if (sortKey === 'is_buy_hand') {
				if (!!valA === !!valB) {
					return String(a.stock_name).localeCompare(String(b.stock_name), 'vi', { sensitivity: 'base' });
				}
				return Number(!!valB) - Number(!!valA);
			}

			if (['current_profit'].includes(sortKey)) {
				return (
					Number(String(valB).replace(/%$/, '')) - Number(String(valA).replace(/%$/, ''))
				);
			}
			return Number(valB) - Number(valA);
		});

		return sorted;
	};

	useEffect(() => {
		setArrayConfig((prevArr: any) => {
			const newArr = sortArrHandle(prevArr, sortKey);
			return newArr;
		});
	}, [sortKey]);

	const handleSaveConfig = async (
		stock_id: string,
		is_block_buy: boolean,
		is_block_sell: boolean,
	) => {
		const data = {
			stock_id: stock_id,
			is_block_buy: is_block_buy,
			is_block_sell: is_block_sell,
		};
		setIsLoadingStatus(true);
		updateConfig(
			data,
			async (res: any) => {
				const dataRes = res.data;
				setArrayConfig(() =>
					arrConfig.map((item: any) =>
						item.stock_id == dataRes.stock_id
							? {
								...item,
								is_block_buy: dataRes.is_block_buy,
								is_block_sell: dataRes.is_block_sell,
							}
							: item,
					),
				);
				setIsLoadingStatus(false);
				addToast(
					<Toasts
						title='Update notifications'
						iconColor='success'
						icon='TaskAlt'
						isDismiss>
						Update config successfully
					</Toasts>,
					{
						autoDismiss: true,
					},
				);
			},
			(res: any) => {
				setIsLoadingStatus(false);
				addToast(
					<Toasts title='Create notifications' icon='Cancel' iconColor='danger' isDismiss>
						{res?.message}
					</Toasts>,
					{
						autoDismiss: true,
					},
				);
			},
		);
	};
	useEffect(() => {
		async function fetchData() {
			const template = await getTemplateConfigApi();
			setIsTemplate(JSON.stringify(template) !== '{}' ? true : false);
		}
		fetchData();
	}, []);
	const { setValues, ...formik } = useFormik({
		initialValues: {
			...stocks,
			checkedAll: false,
			checked: [],
		},
		onSubmit: async (values) => {
			if (isTemplate) {
				const mappedArray = values.checked.map((value: any) => ({
					account_id: value,
				}));
				const data = {
					chart_following: currentChart,
					chart_trading: currentChartTrading,
					stock_id: currentId,
					vpses: mappedArray,
				};
				console.log('check data create config: ', data);
				setIsLoading(true);
				createConfigRun(
					data,
					async (res: any) => {
						setIsLoading(false);
						addToast(
							<Toasts
								title='Create notifications'
								iconColor='success'
								icon='TaskAlt'
								isDismiss>
								Tạo cài đặt cho mã cổ phiếu thành công
							</Toasts>,
							{
								autoDismiss: true,
							},
						);
						setValues({
							id_config: '',
							timeRunning: '',
							id: '',
							id_account: '',
						});
						const { userConfigs } = await authService.getConfig();
						const sortedUserConfigs = sortArrHandle(userConfigs, sortKey);
						if (isExistStock && sortedUserConfigs) {
							const filteredConfigs = sortedUserConfigs.filter(
								(item: any) => Number(item.volume_buy) > 0,
							);
							setArrayConfig(filteredConfigs);
						} else {
							setArrayConfig(sortedUserConfigs);
						}
					},
					(res: any) => {
						setIsLoading(false);
						addToast(
							<Toasts
								title='Create notifications'
								icon='Cancel'
								iconColor='danger'
								isDismiss>
								{res?.message}
							</Toasts>,
							{
								autoDismiss: true,
							},
						);
					},
				);
			} else {
				addToast(
					<Toasts title='Create notifications' icon='Cancel' iconColor='danger' isDismiss>
						Vui lòng tạo cấu hình trước khi lưu cài đặt này
					</Toasts>,
					{
						autoDismiss: true,
					},
				);
			}
		},
	});
	// Selected Event
	useEffect(() => {
		if (stocks) setValues({ ...stocks });
		return () => { };
		//	eslint-disable-next-line react-hooks/exhaustive-deps
	}, [setValues, stocks]);

	// Get list stock config
	useEffect(() => {
		async function fetchStocks() {
			const stocks = await authService.getStocks();
			setArrayStocks(stocks ? stocks?.slice(0, 10) : []);
			setArrayStocksOrigin(stocks);
		}
		fetchStocks();
	}, []);

	useEffect(() => {
		async function fetchData() {
			// const { userConfigs } = await authService.getConfig();
			const currentSortKey = sortKeyRef.current;
			const sortedUserConfigs = sortArrHandle(userConfigs, currentSortKey);
			let nextConfigs = sortedUserConfigs;

			if (isExistStock && sortedUserConfigs) {
				nextConfigs = sortedUserConfigs.filter(
					(item: any) => Number(item.volume_buy) > 0,
				);
			}

			setArrayConfig(nextConfigs);

			if (isSearch) {
				const newArr = nextConfigs?.filter(function (item: any) {
					if (searchType === 'symbol') {
						return (
							item?.account_vps
								?.toString()
								.toLocaleLowerCase()
								.includes(keyStockSearch && keyStockSearch?.toLocaleLowerCase()) ||
							item?.stock_name
								?.toString()
								.toLocaleLowerCase()
								.includes(keyStockSearch && keyStockSearch.toLocaleLowerCase())
						);
					} else if (searchType === 'volume') {
						return item?.volume_to_buy == keyStockSearch;
					} else if (searchType === 'level') {
						return item?.level == keyStockSearch;
					} else if (searchType === 'is_buy_hand') {
						return !!item?.is_buy_hand;
					}
				});
				setArraySearch(newArr);
			}
		}
		fetchData();
		// const intervalId = setInterval(fetchData, 3000);
		// return () => clearInterval(intervalId);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [isBlockBuy, isBlockSell, userConfigs, isSearch, keyStockSearch, searchType]);

	useEffect(() => {
		const newArr = arrStocksOrigin?.filter(function (item: any) {
			return (
				item?.name
					?.toString()
					.toLocaleLowerCase()
					.includes(searchKey && searchKey?.toLocaleLowerCase()) ||
				item?.symbol
					?.toString()
					.toLocaleLowerCase()
					.includes(searchKey && searchKey.toLocaleLowerCase())
			);
		});
		searchKey && setArrayStocks(newArr);
	}, [searchKey, arrStocksOrigin]);

	useEffect(() => {
		if (!formik?.values.checkedAll) {
			setValues({ ...formik?.values, checked: [] });
		} else {
			const arrIndex = accountsVps?.map((item: any) => {
				return item?.id.toString();
			});
			setValues({ ...formik?.values, checked: [...arrIndex] });
		}
		//	eslint-disable-next-line react-hooks/exhaustive-deps
	}, [formik?.values.checkedAll, setValues, accountsVps]);

	const paginateArray = useCallback(() => {
		if (isSearch) {
			setArrayRender(arrSearch?.slice((currentPage - 1) * perPage, currentPage * perPage));
		} else {
			setArrayRender(arrConfig?.slice((currentPage - 1) * perPage, currentPage * perPage));
		}
	}, [isSearch, arrSearch, currentPage, perPage, arrConfig]);
	useEffect(() => {
		paginateArray();
	}, [paginateArray]);
	const removePercentage = (input: any) => {
		if (typeof input !== 'string') {
			input = String(input);
		}
		return parseFloat(input.replace('%', '').trim());
	};
	// Tổng volume_to_buy nếu volume_buy > 0
	const sumVolumeNeedBuy = (arrConfig?: any[]): number => {
		if (!Array.isArray(arrConfig)) return 0;
		return arrConfig.reduce(
			(sum, item) =>
				sum + (Number(item?.volume_buy) > 0 ? Number(item?.volume_to_buy ?? 0) : 0),
			0,
		);
	};
	// Tính tổng volume_buy
	const sumVolumeBuy = (arrConfig?: any[]): number => {
		if (!Array.isArray(arrConfig)) return 0;
		return arrConfig.reduce((sum, item) => sum + Number(item?.volume_buy ?? 0), 0);
	};

	// Tính tổng volume_trade
	const sumVolumeTrade = (arrConfig?: any[]): number => {
		if (!Array.isArray(arrConfig)) return 0;
		return arrConfig.reduce((sum, item) => sum + Number(item?.volume_trade ?? 0), 0);
	};

	// Tính phần trăm (tránh chia cho 0)
	const percent = (a: number, b: number): number => {
		if (!b) return 0;
		return Math.round((a / b) * 100);
	};
	const [flashMap, setFlashMap] = useState<Record<string, FlashEntry>>({});
	const prevValuesRef = useRef<Map<any, Record<TrackedField, number>>>(new Map());
	const hasInitializedFlashRef = useRef(false);
	const prevHeaderPercentsRef = useRef<{ buy: number; trade: number } | null>(null);
	const flashTicksRef = useRef<Record<string, number>>({});
	const flashTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

	const triggerFlashKeys = useCallback((updates: Array<{ key: string; dir: FlashDirection }>) => {
		if (updates.length === 0) return;

		const nextEntries: Array<{ key: string; dir: FlashDirection; tick: number }> = updates.map(
			({ key, dir }) => {
				const nextTick = (flashTicksRef.current[key] ?? 0) + 1;
				flashTicksRef.current[key] = nextTick;
				return { key, dir, tick: nextTick };
			},
		);

		setFlashMap((prev) => {
			const next = { ...prev };
			nextEntries.forEach(({ key, dir, tick }) => {
				next[key] = { dir, tick };
			});
			return next;
		});

		nextEntries.forEach(({ key, tick }) => {
			if (flashTimersRef.current[key]) {
				clearTimeout(flashTimersRef.current[key]);
			}
			flashTimersRef.current[key] = setTimeout(() => {
				setFlashMap((current) => {
					if (current[key]?.tick !== tick) return current;
					const copy = { ...current };
					delete copy[key];
					return copy;
				});
				delete flashTimersRef.current[key];
			}, FLASH_DURATION_MS + 50);
		});
	}, []);

	useEffect(() => {
		const timers = flashTimersRef.current;
		return () => {
			Object.values(timers).forEach((timerId) => clearTimeout(timerId));
		};
	}, []);

	useEffect(() => {
		if (!Array.isArray(userConfigs) || userConfigs.length === 0) return;

		const parseFieldValue = (item: any, field: TrackedField): number => {
			if (field === 'current_profit') {
				return removePercentage(item?.current_profit);
			}
			const num = Number(item?.[field]);
			if (!Number.isFinite(num)) return NaN;
			if (field === 'current_price' || field === 'aver_price_buy') {
				return Number(num.toFixed(2));
			}
			return num;
		};

		const changedKeys: Array<{ key: string; dir: FlashDirection }> = [];

		userConfigs.forEach((item: any) => {
			if (item?.id == null) return;
			const nextRecord = {} as Record<TrackedField, number>;
			TRACKED_NUMERIC_FIELDS.forEach((field) => {
				nextRecord[field] = parseFieldValue(item, field);
			});

			const prevRecord = prevValuesRef.current.get(item.id);
			if (hasInitializedFlashRef.current && prevRecord) {
				TRACKED_NUMERIC_FIELDS.forEach((field) => {
					const prevVal = prevRecord[field];
					const nextVal = nextRecord[field];
					if (Number.isFinite(prevVal) && Number.isFinite(nextVal) && nextVal !== prevVal) {
						changedKeys.push({
							key: `${item.id}_${field}`,
							dir: nextVal > prevVal ? 'up' : 'down',
						});
					}
				});
			}

			prevValuesRef.current.set(item.id, nextRecord);
		});

		if (!hasInitializedFlashRef.current) {
			hasInitializedFlashRef.current = true;
			return;
		}

		triggerFlashKeys(changedKeys);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [userConfigs, triggerFlashKeys]);

	const getFlashClassName = (key: string): string => {
		const entry = flashMap[key];
		if (!entry) return '';
		const variant = entry.tick % 2 === 0 ? 'a' : 'b';
		return `flash-${entry.dir}-${variant}`;
	};

	useEffect(() => {
		const buy = sumVolumeBuy(arrConfig);
		const trade = sumVolumeTrade(arrConfig);
		const needBuy = sumVolumeNeedBuy(arrConfig);
		// tránh chia cho 0
		const nextPercentTrade = buy > 0 ? percent(trade, buy) : 0;
		const nextPercentBuy = needBuy > 0 ? percent(buy, needBuy) : 0;
		setPercentTrade(nextPercentTrade);
		setPercentBuy(nextPercentBuy);

		if (isExistStock && Array.isArray(arrConfig) && arrConfig.length > 0) {
			const prevHeader = prevHeaderPercentsRef.current;
			if (prevHeader) {
				const headerUpdates: Array<{ key: string; dir: FlashDirection }> = [];
				if (nextPercentBuy !== prevHeader.buy) {
					headerUpdates.push({
						key: 'header_percentBuy',
						dir: nextPercentBuy > prevHeader.buy ? 'up' : 'down',
					});
				}
				if (nextPercentTrade !== prevHeader.trade) {
					headerUpdates.push({
						key: 'header_percentTrade',
						dir: nextPercentTrade > prevHeader.trade ? 'up' : 'down',
					});
				}
				triggerFlashKeys(headerUpdates);
			}
			prevHeaderPercentsRef.current = {
				buy: nextPercentBuy,
				trade: nextPercentTrade,
			};
		}
	}, [arrConfig, isExistStock, triggerFlashKeys]);
	return (
		<Card>
			<FormStyled>
				<div className='col-12'></div>
				<CardBody className='abc'>
					<form className='row g-3 align-items-center mb-4'>
						<div className='d-flex align-items-center'>
							<label htmlFor='sortOption' className='me-2 fw-bold mb-0'>
								Sắp xếp theo
							</label>
							<select
								id='sortKey'
								value={sortKey}
								onChange={(e) => setSortKey(e.target.value)}
								className='form-select form-select-sm'
								style={{ minWidth: '180px', width: 'auto' }}>
								<option value='stock_name'>ABC</option>
								<option value='is_buy_hand'>Danh sách mua tay</option>
								<option value='level'>Level</option>
								<option value='volume_to_buy'>Khối lượng mua dự kiến</option>
								<option value='volume_buy'>Khối lượng đã mua</option>
								<option value='volume_trade'>Khối lượng đã về</option>
								<option value='current_price'>Giá hiện tại</option>
								<option value='current_profit'>Lời/lỗ</option>
							</select>
						</div>
						<div className='col-8 col-md-3 col-lg-2'>
							<FormItem label='Tìm kiếm theo'>
								<select
									className='form-select cursor-pointer'
									style={{ height: '48px' }}
									value={searchType}
									onChange={(e) => {
										setSearchType(e.target.value);
										if (e.target.value === 'is_buy_hand') {
											setIsSearch(true);
											setCurrentPage(1);
										}
									}}>
									<option value='symbol'>Mã cổ phiếu</option>
									<option value='volume'>Khối lượng mua dự kiến</option>
									<option value='level'>Level</option>
									<option value='is_buy_hand'>Các mã đang mua tay</option>
								</select>
							</FormItem>
						</div>

						{searchType !== 'is_buy_hand' && (
							<div className='col-8 col-md-3 col-lg-3'>
								<FormItem
									label={
										searchType === 'symbol'
											? 'Mã cổ phiếu'
											: searchType === 'volume'
												? 'Khối lượng'
												: 'Level'
									}>
									<Input
										id='search'
										type={searchType === 'symbol' ? 'text' : 'number'}
										placeholder={
											searchType === 'symbol'
												? 'Chọn mã cổ phiếu'
												: searchType === 'volume'
													? 'Chọn khối lượng'
													: 'Chọn level'
										}
										autoComplete='search'
										value={keyStockSearch}
										onChange={(e: any) => setKeyStockSearch(e.target.value)}
										style={{ minHeight: '48px' }}
										onFocus={() => {
											formik.setErrors({});
										}}
										onKeyDown={(e: any) => {
											if (e.key === 'Enter') {
												e.preventDefault();
												handleSearch();
											}
										}}
									/>
								</FormItem>
							</div>
						)}

						<div className='col-6 col-md-3 col-lg-2 d-flex align-self-end justify-content-md-end '>
							<FormGroup className='w-100'>
								<Button
									color='primary'
									className='w-100'
									style={{ minHeight: '48px' }}
									rounded={1}
									onClick={handleSearch}>
									Tìm kiếm
								</Button>
							</FormGroup>
						</div>

						<div className='col-6 col-md-3 col-lg-2 d-flex align-self-end justify-content-md-start'>
							<FormGroup className='w-100'>
								<Button
									color='light'
									className='w-100'
									style={{ minHeight: '48px' }}
									size='lg'
									rounded={1}
									onClick={handleRefresh}>
									Làm mới
								</Button>
							</FormGroup>
						</div>

						{isExistStock && (
							<div className='col-12 d-flex align-items-center justify-content-end pe-4' style={{ gap: '10px', marginBottom: '10px' }}>
								<span className="fw-bold fs-6">BÁN NHANH TẤT CẢ:</span>
								{(() => {
									const ownedStocks = arrConfig.filter(
										(item: any) => Number(item.volume_trade) > 0,
									);
									const isAllON = ownedStocks.length > 0 && ownedStocks.every((item: any) => item.is_sell_hand);
									return (
										<StyledToggleButton
											style={{
												backgroundColor: isAllON ? '#5FD068' : '#a24022',
												color: '#f5f5f5',
												width: '85px',
												marginRight: '12px',
												padding: '10px 14px 10px 8px'
											}}
											onClick={() => {
												if (ownedStocks.length === 0) {
													addToast(
														<Toasts
															title='Thông báo'
															iconColor='warning'
															icon='Warning'
															isDismiss>
															Không có cổ phiếu nào để bán
														</Toasts>,
														{ autoDismiss: true },
													);
													return;
												}
												setIsOpenDelete(true);
												setInfo({
													isSellAll: true,
													ownedStocks,
													stock_name: 'TẤT CẢ CỔ PHIẾU',
													account_vps: Array.from(new Set(ownedStocks.map((s: any) => s.account_vps))).join(', '),
												});
												setIsOpenEdit(false);
												setIsOptions({
													isOpen: true,
													isBuy: false,
													isSell: true,
													isTrade: isAllON, // if true (all are ON), it means we want to turn OFF (stopTradeFast).
												});
											}}>
											{isAllON ? '⚡ ON' : '🛑 OFF'}
										</StyledToggleButton>
									);
								})()}
							</div>
						)}
					</form>
					<div className='row g-4'>
						<div className='col-lg-12'>
							<FormGroup className='col-12 ' id='id_account'>
								<table
									style={{
										display: 'block',
										maxHeight: '1200px',
										overflow: 'scroll',
									}}
									className='table table-modern table-hover table-account'>
									<thead>
										<tr>
											<th>STT</th>
											<th>MÃ CP </th>
											<th>TK SSI</th>
											<th>KL MUA DỰ KIẾN </th>
											<th>LEVEL</th>
											<th>
												KL ĐÃ MUA
												{isExistStock && (
													<span
														className={`header-percent-flash ${getFlashClassName('header_percentBuy')}`}
														style={{
															color: '#02FF00',
															whiteSpace: 'nowrap',
														}}>
														{` (${percentBuy} %)`}
													</span>
												)}
											</th>
											<th>
												KL ĐÃ VỀ
												{isExistStock && (
													<span
														className={`header-percent-flash ${getFlashClassName('header_percentTrade')}`}
														style={{
															color: '#02FF00',
															whiteSpace: 'nowrap',
														}}>
														{` (${percentTrade} %)`}
													</span>
												)}
											</th>
											<th>GIÁ HIỆN TẠI </th>
											<th>GIÁ VỐN</th>
											<th>LỜI / LỖ </th>
											<th>MUA TỰ ĐỘNG</th>
											<th>BÁN TỰ ĐỘNG</th>
											<th>MUA TAY</th>
											<th>
												<div className='mb-1'>BÁN TAY</div>
											</th>
											<th>TUỲ CHỌN</th>
										</tr>
									</thead>
									<tbody>
										{arrRender?.map((item: any, index: any) => (
											<tr key={item?.id}>
												<th>{index + 1 + (currentPage - 1) * perPage}</th>
												<th style={{ verticalAlign: 'middle' }}>
													<span
														style={{
															color:
																removePercentage(item?.current_profit) > 0
																	? '#02FF00'
																	: '#f35421',
														}}>
														{item?.stock_name}{' '}
													</span>
												</th>
												<th>{item?.account_vps}</th>
												<th
													style={
														isEdit == item?.id ? { padding: '0' } : {}
													}>
													{isEdit == item?.id ? (
														<input
															type='number'
															placeholder='Số lượng cổ phiếu'
															autoComplete='volume'
															min={0}
															onChange={(e: any) => {
																setAmountBuy(e.target.value);
															}}
															value={amountBuy}
															style={{ width: '100%' }}
														/>
													) : (
														<span
															className={`value-flash ${getFlashClassName(
																`${item?.id}_volume_to_buy`,
															)}`}>
															{Number(
																item?.volume_to_buy,
															).toLocaleString()}
														</span>
													)}
												</th>
												<th>
													<span
														className={`value-flash ${getFlashClassName(
															`${item?.id}_level`,
														)}`}>
														{item?.level}
													</span>
												</th>
												<th>
													<span
														className={`value-flash ${getFlashClassName(
															`${item?.id}_volume_buy`,
														)}`}>
														{Number(item?.volume_buy).toLocaleString()}
													</span>
												</th>
												<th>
													<span
														className={`value-flash ${getFlashClassName(
															`${item?.id}_volume_trade`,
														)}`}>
														{Number(
															item?.volume_trade,
														).toLocaleString()}
													</span>
												</th>
												<th style={{ color: '#5FD068' }}>
													<span
														className={`value-flash ${getFlashClassName(
															`${item?.id}_current_price`,
														)}`}>
														{Number(item?.current_price).toFixed(2)}
													</span>
												</th>
												<th>
													<span
														className={`value-flash ${getFlashClassName(
															`${item?.id}_aver_price_buy`,
														)}`}>
														{Number(item?.aver_price_buy).toFixed(2)}
													</span>
												</th>
												<th style={{ verticalAlign: 'middle' }}>
													<span
														className={`value-flash ${getFlashClassName(
															`${item?.id}_current_profit`,
														)}`}
														style={{
															color:
																removePercentage(
																	item?.current_profit,
																) > 0
																	? '#02FF00'
																	: '#f35421',
														}}>
														{item?.current_profit}%
													</span>
												</th>
												<th>
													<div>{`${item?.following_chart_buy} - ${item?.trading_chart_buy}`}</div>
													<StyledToggleButton
														style={{
															backgroundColor: item?.is_block_buy
																? '#a24022'
																: '#5FD068',
															color: item?.is_block_buy
																? '#f5f5f5 '
																: '#f5f5f5',
														}}
														onClick={() => {
															handleSaveConfig(
																item?.stock_id,
																!item?.is_block_buy,
																item?.is_block_sell,
															);
														}}>
														{item?.is_block_buy ? 'OFF' : 'ON'}
													</StyledToggleButton>
												</th>
												<th>
													<div>{`${item?.following_chart_sell} - ${item?.trading_chart_sell}`}</div>
													<StyledToggleButton
														style={{
															backgroundColor: item?.is_block_sell
																? '#a24022'
																: '#5FD068',
															color: item?.is_block_sell
																? '#f5f5f5 '
																: '#f5f5f5',
														}}
														onClick={() => {
															handleSaveConfig(
																item?.stock_id,
																item?.is_block_buy,
																!item?.is_block_sell,
															);
														}}>
														{item?.is_block_sell ? 'OFF' : 'ON'}
													</StyledToggleButton>
												</th>
												<th>
													<div>{item?.trading_chart_buy}</div>
													<StyledToggleButton
														icon={isLoading ? undefined : 'Run'}
														style={{
															backgroundColor: item?.is_buy_hand
																? '#5FD068' // dark green
																: '#a24022', // dark red
															color: item?.is_buy_hand
																? '#f5f5f5'
																: '#f5f5f5 ',
														}}
														onClick={() => {
															setIsOpenDelete(true);
															setInfo(item);
															setIsOpenEdit(false);
															setIsOptions({
																isOpen: true,
																isBuy: true,
																isSell: false,
																isTrade: !!item?.is_buy_hand,
															});
														}}>
														{isLoading && <Spinner isSmall inButton />}
														{item?.is_buy_hand ? 'ON' : 'OFF'}
													</StyledToggleButton>
												</th>
												<th>
													<div>{item?.trading_chart_sell}</div>
													<StyledToggleButton
														icon={isLoading ? undefined : 'Run'}
														style={{
															backgroundColor: item?.is_sell_hand
																? '#5FD068' // dark green
																: '#a24022', // dark red
															color: item?.is_sell_hand
																? '#f5f5f5'
																: '#f5f5f5  ',
														}}
														onClick={() => {
															setIsOpenDelete(true);
															setInfo(item);
															setIsOpenEdit(false);
															setIsOptions({
																isOpen: true,
																isBuy: false,
																isSell: true,
																isTrade: !!item?.is_sell_hand,
															});
														}}>
														{isLoading && <Spinner isSmall inButton />}
														{item?.is_sell_hand ? 'ON' : 'OFF'}
													</StyledToggleButton>
												</th>

												<th>
													<div style={{ display: 'flex', gap: '10px' }}>
														<Button
															icon={isLoading ? undefined : 'Run'}
															isLight
															color={'warning'}
															onClick={() => {
																setIsOpenEdit(true);
																setInfo(item);
																setIsOpenDelete(true);

																setIsOptions({
																	isOpen: false,
																	isBuy: false, //
																	isSell: false, //
																});
															}}>
															{isLoading && (
																<Spinner isSmall inButton />
															)}
															Sửa
														</Button>

														<Button
															icon={isLoading ? undefined : 'Run'}
															isLight
															color={'danger'}
															onClick={() => {
																setInfo(item);
																setIsOpenDelete(true);
																setIsOpenEdit(false);
																setIsOptions({
																	isOpen: false,
																	isBuy: false, //
																	isSell: false, //
																});
															}}>
															{isLoading && (
																<Spinner isSmall inButton />
															)}
															Xoá
														</Button>
													</div>
												</th>
											</tr>
										))}
									</tbody>
								</table>
							</FormGroup>
						</div>
					</div>
				</CardBody>
				<PaginationButtons
					data={arrConfig}
					label='customers'
					setCurrentPage={setCurrentPage}
					currentPage={currentPage}
					perPage={perPage}
					setPerPage={setPerPage}
				/>
				{!isExistStock && (
					<div className='d-flex fs-4 my-4 gap-2'>
						<p>{activeAdd ? 'Vui lòng nhập thông tin' : 'Thêm mã chứng khoán'}</p>
						{!activeAdd && <AddBox onClick={() => setActiveAdd(true)} />}
					</div>
				)}
				{activeAdd && (
					<div className='col-12'>
						<div className=' col-12'>
							<div className='col-12 my-3 d-flex flex-wrap gap-4'>
								<div className='col-xl-3 col-12'>
									<SearchStock
										currentId={currentId}
										setCurrentId={setCurrentId}
										formik={formik}
										dataList={arrayStocks}
										searchKey={searchKey}
										setSearchKey={setSearchKey}
										label='Mã cổ phiếu'
										placeholder='Chọn mã cổ phiếu'
										selectKey='id_config'
									/>
								</div>

								<div className='col-xl-3 col-12'>
									<FormGroup
										className=' col-12'
										id='id_config'
										label='Chọn chart theo dõi'>
										<Select
											id='id_config'
											className='col-lg-4 '
											ariaLabel='Board select'
											placeholder='Chọn chart'
											onChange={(e: any) => setCurrentChart(e.target.value)}
											value={currentChart}>
											{times?.map((item: any) => {
												return (
													<Option key={item} value={item}>
														{item}
													</Option>
												);
											})}
										</Select>
									</FormGroup>
								</div>
								<div className='col-xl-3 col-12'>
									<FormGroup
										className=' col-12'
										id='id_config_trading'
										label='Chọn chart hành động'>
										<Select
											id='id_config_trading'
											className='col-lg-4 '
											ariaLabel='Board select'
											placeholder='Chọn chart'
											onChange={(e: any) =>
												setCurrentChartTrading(e.target.value)
											}
											value={currentChartTrading}>
											{times?.map((item: any) => {
												return (
													<Option key={item} value={item}>
														{item}
													</Option>
												);
											})}
										</Select>
									</FormGroup>
								</div>
							</div>
						</div>
					</div>
				)}
				{activeAdd && (
					<div className='d-flex justify-content-end mt-3 mb-3'>
						<Button
							className='ml-3'
							icon={isLoading ? undefined : 'Run'}
							isLight
							size='lg'
							color={'danger'}
							onClick={() => setActiveAdd(false)}>
							{isLoading && <Spinner isSmall inButton />}
							{isLoading ? 'Saving' : 'Huỷ'}
						</Button>
						<Button
							className='ml-3'
							icon={isLoading ? undefined : 'Run'}
							isLight
							color={'success'}
							size='lg'
							onClick={formik?.handleSubmit}
							// isDisable={!(formik?.values?.checked?.length > 0 && currentId)}
							isDisable={!currentId}>
							{isLoading && <Spinner isSmall inButton />}
							{isLoading ? 'Saving' : 'Lưu'}
						</Button>
					</div>
				)}
			</FormStyled>
		</Card>
	);
};

export default Form;
